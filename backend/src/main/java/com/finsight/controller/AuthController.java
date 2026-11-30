package com.finsight.controller;

import com.finsight.model.User;
import com.finsight.model.Wallet;
import com.finsight.repository.UserRepository;
import com.finsight.repository.WalletRepository;
import com.finsight.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.*;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{3,40}$");
    private static final BigDecimal INITIAL_VIRTUAL_BALANCE = new BigDecimal("1000000.00");

    private final UserRepository userRepository;
    private final WalletRepository walletRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public AuthController(UserRepository userRepository, WalletRepository walletRepository,
                          JwtService jwtService, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.walletRepository = walletRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    // ─────────────────────────────────────────────────────────────
    // POST /api/auth/register
    // ─────────────────────────────────────────────────────────────
    @PostMapping("/register")
    @Transactional
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        String rawUsername = body.getOrDefault("username", "").trim();
        String password = body.getOrDefault("password", "").trim();
        String displayName = body.getOrDefault("displayName", "").trim();
        String email = body.getOrDefault("email", "").trim();

        if (!USERNAME_PATTERN.matcher(rawUsername).matches()) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "message", "Username must be 3–40 characters (letters, numbers, _ or -)"
            ));
        }
        if (password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "message", "Password must be at least 6 characters long"
            ));
        }

        String username = rawUsername.toLowerCase(Locale.ROOT);
        if (userRepository.findByUsernameIgnoreCase(username).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                "success", false,
                "message", "Username '" + username + "' is already taken"
            ));
        }

        User user = userRepository.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(password))
                .displayName(displayName.isBlank() ? username : displayName)
                .email(email)
                .role("INVESTOR")
                .build());

        if (walletRepository.findById(username).isEmpty()) {
            walletRepository.save(Wallet.builder()
                    .userId(username)
                    .balance(INITIAL_VIRTUAL_BALANCE)
                    .build());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(buildAuthResponse(user));
    }

    // ─────────────────────────────────────────────────────────────
    // POST /api/auth/login
    // ─────────────────────────────────────────────────────────────
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String username = body.getOrDefault("username", "").trim();
        String password = body.getOrDefault("password", "").trim();

        Optional<User> userOpt = userRepository.findByUsernameIgnoreCase(username);

        if (userOpt.isEmpty()) {
            return ResponseEntity.status(401).body(Map.of(
                "success", false,
                "message", "Invalid username or password"
            ));
        }

        User user = userOpt.get();
        boolean passwordMatches = false;
        String storedPassword = user.getPassword();

        if (storedPassword.startsWith("$2a$") || storedPassword.startsWith("$2b$") || storedPassword.startsWith("$2y$")) {
            passwordMatches = passwordEncoder.matches(password, storedPassword);
        } else {
            // Plain-text match fallback (e.g. from previous seeder) + auto-upgrade to BCrypt
            if (storedPassword.equals(password)) {
                passwordMatches = true;
                user.setPassword(passwordEncoder.encode(password));
                userRepository.save(user);
            }
        }

        if (!passwordMatches) {
            return ResponseEntity.status(401).body(Map.of(
                "success", false,
                "message", "Invalid username or password"
            ));
        }

        return ResponseEntity.ok(buildAuthResponse(user));
    }

    // ─────────────────────────────────────────────────────────────
    // GET /api/auth/me   (authenticated via JWT)
    // ─────────────────────────────────────────────────────────────
    @GetMapping("/me")
    public ResponseEntity<?> me(Principal principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "Not authenticated"));
        }
        Optional<User> userOpt = userRepository.findByUsernameIgnoreCase(principal.getName());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "User not found"));
        }
        return ResponseEntity.ok(Map.of(
            "success", true,
            "user", toUserMap(userOpt.get())
        ));
    }

    // ─────────────────────────────────────────────────────────────
    // POST /api/auth/logout  (stateless — client discards token)
    // ─────────────────────────────────────────────────────────────
    @PostMapping("/logout")
    public ResponseEntity<?> logout() {
        return ResponseEntity.ok(Map.of("success", true, "message", "Logged out successfully. Discard your token."));
    }

    private Map<String, Object> buildAuthResponse(User user) {
        String token = jwtService.generateToken(user.getUsername(), Map.of(
                "displayName", user.getDisplayName() != null ? user.getDisplayName() : "",
                "role", user.getRole() != null ? user.getRole() : "INVESTOR"
        ));
        return Map.of(
                "success", true,
                "token", token,
                "user", toUserMap(user)
        );
    }

    private Map<String, Object> toUserMap(User user) {
        return Map.of(
                "username", user.getUsername(),
                "displayName", user.getDisplayName() != null ? user.getDisplayName() : "",
                "email", user.getEmail() != null ? user.getEmail() : "",
                "role", user.getRole() != null ? user.getRole() : "INVESTOR"
        );
    }
}
