# SOFTWARE ENGINEERING LAB (UCS503P)
## MID-TERM PROJECT REPORT

---

# **FinSight AI — Intelligent Financial Investment & Paper Trading Platform**
### *A Real-Time, Microservice-Driven Equity Analytics & Simulated Investment Engine*

**Academic Year:** 2026–2027  
**Course Code:** UCS503P — Software Engineering Laboratory  
**Author / Lead Developer:** Mayank Mahajan  
**Project Repository:** `https://github.com/mayankmahajan243-ai/UCS503P-2026-27-FinAi.git`  
**Evaluation Stage:** Mid-Term Project Defense  

---

## 📋 Executive Summary & Abstract

Traditional stock market education and retail investing suffer from two critical pain points: **financial risk in live execution** and the **opacity of "black-box" artificial intelligence models**. Beginners lose substantial capital due to emotional trading without risk discipline, while seasoned traders mistrust algorithmic tools that output trade signals without transparent justification.

**FinSight AI** is an enterprise-grade, full-stack financial technology platform designed to bridge this gap. Developed under strict Software Engineering principles, the platform delivers:
1. **Explainable 4-Factor AI Stock Scoring**: Evaluates Indian equities (Nifty 50) across Fundamentals (25%), Valuation (25%), Momentum (25%), and Leverage Risk (25%) using a hybrid engine blending Spring Boot rule heuristics (70%) with a Python FastAPI microservice (30%).
2. **High-Frequency Market Streaming**: Pushes real-time simulated price ticks over bidirectional WebSockets (STOMP/SockJS) every 800 milliseconds, eliminating HTTP polling overhead.
3. **Transactional Virtual Paper Trading**: A simulated environment providing ₹10,00,000 in virtual capital, enforcing ACID-compliant ledger transactions, weighted-average cost accounting, and a 2-step order confirmation safeguard.
4. **Dynamic Multi-Group Watchlists & Price Alerts**: Supports arbitrary named watchlist groups, instantaneous stock lookup, and real-time threshold alerts evaluated directly against market feeds.

This mid-term report documents the complete Software Requirements Specification (SRS), system architectural choices, relational database modeling, and formal UML designs including **Use Case Modeling with complete scenarios**, **Comprehensive Object-Oriented Class Modeling**, and **Activity Workflow Modeling**.

---

## 1. 🎯 Project Overview & Problem Definition

### 1.1 Background & Motivation
Retail participation in Indian financial markets has grown exponentially over the past five years. However, SEBI studies demonstrate that over 90% of active retail traders incur net losses. Contributing factors include:
- Lack of hands-on simulation environments that accurately mirror real market conditions.
- Prohibitive subscription costs for institutional analytical suites (e.g., Bloomberg Terminal, Refinitiv Eikon).
- Black-box prediction tools that provide price forecasts without underlying financial metrics.

### 1.2 Problem Statement
*"To architect, engineer, and deploy a secure, fault-tolerant, and responsive full-stack investment platform that simulates high-frequency equity trading, enforces capital preservation rules, and provides transparent, multi-factor algorithmic stock ratings without external execution risk."*

### 1.3 Project Objectives
- **Obj-1 (Security)**: Implement stateless authentication via cryptographically signed JWT tokens and BCrypt password encryption.
- **Obj-2 (Real-Time Performance)**: Deliver sub-second (800ms) market price updates to the web client using WebSockets with batched database writes.
- **Obj-3 (Financial Integrity)**: Ensure 100% ACID compliance for all virtual trades, preventing negative balances, race conditions, or inaccurate holding valuations.
- **Obj-4 (Explainability)**: Replace black-box forecasting with a transparent 4-factor scoring model that outputs explainable investment theses (e.g., BUY, ACCUMULATE, HOLD).
- **Obj-5 (Fault Tolerance)**: Decouple machine learning services via a microservice architecture equipped with an automated Circuit Breaker pattern.

---

## 2. 🏛️ System Architecture & Technology Stack

FinSight AI employs a **decoupled, event-driven microservice and layered MVC architecture**:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       PRESENTATION LAYER (Frontend)                     │
│        React 19 SPA + Vite 7 + Recharts + Lucide + STOMP / SockJS       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                     REST (JWT)      │     WebSocket (/topic/prices)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     APPLICATION LAYER (Spring Boot 3.5.4)               │
│  ┌─────────────────────────┐ ┌────────────────────────────────────────┐ │
│  │   Security & Filter     │ │          Core Services                 │ │
│  │  JwtAuthFilter + BCrypt │ │ - TradeService (@Transactional)        │ │
│  └─────────────────────────┘ │ - PortfolioService                     │ │
│  ┌─────────────────────────┐ │ - MarketSyncService (800ms WebSocket)  │ │
│  │   Circuit Breaker Client│ │ - AIInsightsService (Hybrid Blend)     │ │
│  │   AiServiceClient       │ └────────────────────────────────────────┘ │
│  └───────────┬─────────────┘ └───────────────────┬────────────────────┘ │
└──────────────┼───────────────────────────────────┼──────────────────────┘
               │                                   │
          REST / JSON                          JPA / Hibernate
       (Auto-Fallback)                             │
               ▼                                   ▼
┌───────────────────────────────┐     ┌───────────────────────────────────┐
│       AI MICROSERVICE         │     │         PERSISTENCE LAYER         │
│  FastAPI (Python 3.11)        │     │         PostgreSQL 17             │
│  - Rule Scoring (/score)      │     │  - app_users, wallets, stocks,    │
│  - Lexical Sentiment          │     │    holdings, transactions,        │
│  - Concentration Diagnostics  │     │    watchlists, price_alerts       │
└───────────────────────────────┘     └───────────────────────────────────┘
```

### 2.1 Technology Stack Rationale

| Tier | Technology | Technical Rationale |
|:---|:---|:---|
| **Client UI** | React 19, Vite 7, CSS Variables | High-speed component rendering, responsive dark-mode styling, zero-latency virtual DOM updates. |
| **Data Visualization** | Recharts (SVG) & Lucide React | Interactive time-series net worth area charts, sector allocation donuts, responsive SVG icons. |
| **Backend Core** | Java 21, Spring Boot 3.5.4 | Enterprise concurrency, robust transactional guarantees (`@Transactional`), robust dependency injection. |
| **Security** | Spring Security 6, JJWT 0.12.6, BCrypt | Stateless authorization, zero server session state, cryptographically signed claims. |
| **Streaming** | Spring WebSocket + STOMP + SockJS | Bidirectional TCP streaming for live price updates (800ms intervals) with fallback capabilities. |
| **Database** | PostgreSQL 17 | ACID-compliant relational storage, foreign key constraints, composite unique indexes. |
| **AI Microservice** | Python 3.11, FastAPI, Pydantic | High-throughput asynchronous HTTP handling, mathematical calculation via NumPy, rapid NLP dictionary checks. |

---

## 3. 📋 Software Requirements Specification (SRS)

### 3.1 Functional Requirements (FR)

- **FR-1: Authentication & Access Control**
  - FR-1.1: System shall authenticate users using username and password with BCrypt verification.
  - FR-1.2: System shall generate an HMAC-SHA256 signed JWT token upon successful authentication.
  - FR-1.3: System shall validate tokens on every protected endpoint via `JwtAuthFilter`.
- **FR-2: Real-Time Market Data & Heatmap**
  - FR-2.1: System shall maintain real-time pricing for the 50 constituent equities of the Nifty 50 index.
  - FR-2.2: `MarketSyncService` shall broadcast live price ticks every 800ms over WebSocket topic `/topic/prices`.
  - FR-2.3: The UI shall display an interactive Market Heatmap color-coded by daily percentage change.
- **FR-3: Paper Trading Engine**
  - FR-3.1: System shall execute BUY orders, validating that `walletBalance >= currentPrice * quantity`.
  - FR-3.2: System shall recalculate weighted average buy price when acquiring additional shares of an existing holding:
    $$\text{Average Price}_{\text{new}} = \frac{(\text{Qty}_{\text{old}} \times \text{Price}_{\text{old}}) + (\text{Qty}_{\text{new}} \times \text{Price}_{\text{exec}})}{\text{Qty}_{\text{total}}}$$
  - FR-3.3: System shall execute SELL orders only if existing `holdingQuantity >= orderQuantity`.
  - FR-3.4: System shall enforce a 2-step confirmation check in the UI prior to order submission.
- **FR-4: Portfolio & Risk Analytics**
  - FR-4.1: System shall compute total invested value, current market valuation, and unrealized profit/loss in real time.
  - FR-4.2: System shall compute a Diversification Score (0–100) based on position count and asset concentration.
- **FR-5: Multi-Group Watchlists**
  - FR-5.1: Users shall be able to create an arbitrary number of named watchlist groups (e.g., "Tech Titans", "EV").
  - FR-5.2: Users shall be able to search the 50-stock universe and add/remove stocks instantaneously.
- **FR-6: Explainable AI Stock Scoring**
  - FR-6.1: The backend shall evaluate stocks across 4 institutional dimensions: Fundamentals, Valuation, Momentum, Risk.
  - FR-6.2: The system shall communicate with the Python AI microservice to enrich scores using a 70/30 hybrid blend.
  - FR-6.3: The system shall provide natural language summaries and actionable recommendations (`BUY`, `ACCUMULATE`, `HOLD`, `WATCH`, `AVOID`).
- **FR-7: Price Alerts**
  - FR-7.1: Users shall define price threshold alerts (`ABOVE` or `BELOW`).
  - FR-7.2: System shall dynamically evaluate alert trigger states against live streaming prices.

### 3.2 Non-Functional Requirements (NFR)

- **NFR-1: Performance & Latency**
  - Market data ticks broadcast every 800ms with UI render latency $< 50\text{ms}$.
  - API endpoint responses shall complete within $< 200\text{ms}$ under standard load.
- **NFR-2: Fault Tolerance & Resilience**
  - If the Python AI service fails, the `AiServiceClient` circuit breaker shall trip and automatically fall back to native Java scoring without throwing errors to the user.
- **NFR-3: Data Integrity & ACID Guarantees**
  - All balance and holding modifications must execute inside atomic `@Transactional` database boundaries.
- **NFR-4: Security & Compliance**
  - Passwords shall never be stored in plain text; BCrypt work factor 10 must be enforced.
  - Passwords must be omitted from JSON responses via `@JsonIgnore`.

---

## 4. 🗄️ Relational Database Schema

```mermaid
erDiagram
    app_users ||--|| wallets : "owns"
    app_users ||--o{ holdings : "holds"
    app_users ||--o{ transactions : "executes"
    app_users ||--o{ watchlists : "curates"
    app_users ||--o{ price_alerts : "sets"
    stocks ||--o{ holdings : "referenced_in"
    stocks ||--o{ transactions : "traded_in"
    stocks ||--o{ watchlists : "tracked_in"
    stocks ||--o{ price_alerts : "monitored_in"

    app_users {
        bigserial id PK
        varchar username UK
        varchar password
        varchar display_name
        varchar email
        varchar role
        timestamp created_at
    }

    wallets {
        varchar user_id PK
        numeric balance
        timestamp updated_at
    }

    stocks {
        bigserial id PK
        varchar symbol UK
        varchar company_name
        varchar sector
        numeric price
        numeric change_percent
        numeric pe_ratio
        numeric roe
        numeric debt_to_equity
        numeric market_cap
        timestamp updated_at
    }

    holdings {
        bigserial id PK
        varchar user_id FK
        varchar symbol
        numeric quantity
        numeric average_price
    }

    transactions {
        bigserial id PK
        varchar user_id FK
        varchar symbol
        varchar transaction_type
        integer quantity
        numeric price
        numeric total
        timestamp timestamp
    }

    watchlists {
        bigserial id PK
        varchar user_id FK
        varchar symbol
        varchar watchlist_name
    }

    price_alerts {
        bigserial id PK
        varchar user_id FK
        varchar symbol
        numeric target_price
        varchar direction
        boolean active
    }
```

---

## 5. 📐 Detailed UML Modeling

### 5.1 UML Use Case Modeling

The Use Case diagram below captures all functional interactions between the three primary actors (**Investor**, **AI Microservice**, and **Market Feed**) and the FinSight AI system boundary.

```mermaid
graph TB
    subgraph Actors
        INV["🧑‍💼 Investor<br/>(Primary Actor)"]
        AI["🤖 AI Microservice<br/>(System Actor)"]
        MF["📡 Market Feed<br/>(System Actor)"]
    end

    subgraph SYSTEM ["FinSight AI Investment Platform"]
        subgraph MOD_AUTH ["Authentication & Session"]
            UC1["UC-01: User Login & JWT Issuance"]
            UC2["UC-02: Verify Session (/auth/me)"]
            UC3["UC-03: User Logout"]
        end

        subgraph MOD_MARKET ["Market Data & Heatmap"]
            UC4["UC-04: Browse 50 Nifty Equities"]
            UC5["UC-05: Stream Live 800ms Ticks"]
            UC6["UC-06: View Market Heatmap"]
        end

        subgraph MOD_TRADE ["Paper Trading Engine"]
            UC7["UC-07: Execute Paper Buy Order"]
            UC8["UC-08: Execute Paper Sell Order"]
        end

        subgraph MOD_PORTFOLIO ["Portfolio & Wallet"]
            UC9["UC-09: View Holdings & P&L"]
            UC10["UC-10: Audit Trade History"]
            UC11["UC-11: Manage Virtual Cash Ledger"]
        end

        subgraph MOD_WATCHLIST ["Watchlist Hub"]
            UC12["UC-12: Create Named Watchlist Group"]
            UC13["UC-13: Search & Add Stock to Group"]
            UC14["UC-14: Remove Stock / Delete Group"]
        end

        subgraph MOD_AI ["Explainable AI Intelligence"]
            UC15["UC-15: Multi-Factor AI Scoring"]
            UC16["UC-16: News Sentiment Lexicon"]
            UC17["UC-17: Portfolio Concentration Diagnostics"]
            UC18["UC-18: View Explainable AI Rationale"]
        end

        subgraph MOD_ALERTS ["Price Alerts Engine"]
            UC19["UC-19: Create Price Threshold Alert"]
            UC20["UC-20: Evaluate & Delete Alerts"]
        end
    end

    %% Investor Associations
    INV --> UC1
    INV --> UC2
    INV --> UC3
    INV --> UC4
    INV --> UC6
    INV --> UC7
    INV --> UC8
    INV --> UC9
    INV --> UC10
    INV --> UC11
    INV --> UC12
    INV --> UC13
    INV --> UC14
    INV --> UC18
    INV --> UC19
    INV --> UC20

    %% System Actors
    MF --> UC5
    MF -.->|"streams prices to"| UC6
    MF -.->|"evaluates triggers"| UC20

    AI --> UC15
    AI --> UC16
    AI --> UC17
    UC18 -.->|"«include»"| UC15
    UC18 -.->|"«include»"| UC16

    %% Relationships
    UC7 -.->|"«include»"| UC11
    UC8 -.->|"«include»"| UC11
    UC7 -.->|"«extend»"| UC10
    UC8 -.->|"«extend»"| UC10
```

---

### Detailed Use Case Scenarios

#### Use Case Scenario 1: UC-01 User Authentication via JWT & BCrypt

| Field | Description |
|:---|:---|
| **Use Case ID** | **UC-01** |
| **Use Case Name** | Authenticate User & Issue JWT Session |
| **Primary Actor** | Investor (User) |
| **Secondary Actor** | PostgreSQL Database (`app_users`) |
| **Pre-Conditions** | 1. User account exists in database.<br/>2. Network connection between frontend and backend is active. |
| **Post-Conditions** | 1. Valid HMAC-SHA256 JWT returned to client.<br/>2. Token stored in `localStorage`.<br/>3. User session initialized in `AuthContext`. |
| **Trigger** | User submits username and password on the `/login` route. |
| **Main Success Scenario** | 1. User enters username and password into the login form.<br/>2. User clicks "Sign In".<br/>3. Frontend dispatches `POST /api/auth/login`.<br/>4. `AuthController` queries `UserRepository.findByUsername(username)`.<br/>5. PasswordEncoder matches input against stored BCrypt hash.<br/>6. `JwtService.generateToken()` constructs signed token with 24-hour expiration.<br/>7. Server returns HTTP 200 with JWT and user profile metadata.<br/>8. Client stores token, initializes Axios bearer interceptor, and redirects to `/`. |
| **Alternative Flows** | **4a. User Not Found**: Server returns HTTP 401 with `"Invalid username or password"`. Client renders error alert banner.<br/>**5a. Password Mismatch**: Server returns HTTP 401. Client displays error banner.<br/>**5b. Legacy Plain-Text Password**: If stored password is not hashed, system automatically hashes it using BCrypt, persists update, and logs user in. |

---

#### Use Case Scenario 2: UC-07 Execute Paper Buy Order with 2-Step Confirmation

| Field | Description |
|:---|:---|
| **Use Case ID** | **UC-07** |
| **Use Case Name** | Execute Paper Buy Order with 2-Step Confirmation |
| **Primary Actor** | Investor |
| **Secondary Actor** | Trade Engine (`TradeService`), PostgreSQL (`wallets`, `holdings`, `transactions`) |
| **Pre-Conditions** | 1. User is authenticated via JWT.<br/>2. Target stock exists in the Nifty 50 database.<br/>3. User wallet exists. |
| **Post-Conditions** | 1. Virtual wallet debited by `totalCost`.<br/>2. Position in `holdings` created or updated with new weighted average price.<br/>3. Transaction logged in `transactions`. |
| **Trigger** | Investor clicks "Trade" on a stock row, enters quantity, and submits order. |
| **Main Success Scenario** | 1. User clicks "Buy" on stock (e.g. `TCS`).<br/>2. `TradeModal` displays live execution price from in-memory cache.<br/>3. User specifies quantity $Q$. Dynamic cost $C = P \times Q$ is displayed.<br/>4. User clicks "Buy TCS". Modal displays safety check: *"Click again to confirm"*. User clicks confirm.<br/>5. Client sends `POST /api/trade/buy` with JWT header.<br/>6. `TradeService.executeBuy()` opens `@Transactional` scope.<br/>7. System verifies `wallet.balance >= totalCost`.<br/>8. System debits `wallet.balance` by $C$.<br/>9. If holding exists: calculates new weighted average cost:<br/>$\quad\text{Avg Price}_{\text{new}} = \frac{(\text{Qty}_{\text{old}} \times \text{Avg}_{\text{old}}) + (Q \times P)}{\text{Qty}_{\text{old}} + Q}$<br/>10. If holding is new: inserts record with $Q$ and $P$.<br/>11. Appends audit record to `transactions`.<br/>12. Transaction commits; server returns HTTP 200. Modal displays green success banner. |
| **Alternative Flows** | **7a. Insufficient Funds**: `wallet.balance < totalCost`. System throws `RuntimeException("Insufficient funds")`. Controller returns HTTP 400. Client displays red error alert.<br/>**3a. Invalid Quantity**: If $Q \le 0$, order submission button remains disabled in UI. |

---

#### Use Case Scenario 3: UC-15 Multi-Factor Hybrid AI Stock Scoring

| Field | Description |
|:---|:---|
| **Use Case ID** | **UC-15** |
| **Use Case Name** | Compute Multi-Factor Hybrid AI Stock Ratings |
| **Primary Actor** | Investor (Requestor) |
| **Secondary Actors** | `AIInsightsService` (Java), `AiServiceClient` (Circuit Breaker), Python FastAPI (`/score`) |
| **Pre-Conditions** | 1. Stock universe loaded in PostgreSQL.<br/>2. AI Service running on port 9000 (optional). |
| **Post-Conditions** | Composite AI score (0–100), sub-scores, recommendation, and explainable summary generated. |
| **Trigger** | User navigates to `/ai` (AI Insights Lab) or accesses Dashboard. |
| **Main Success Scenario** | 1. Client sends `GET /api/ai/insights/{userId}`.<br/>2. `AIInsightsService` loads all 50 stocks.<br/>3. For each stock, Java computes 4 sub-scores (0–100):<br/>$\quad\bullet$ Fundamentals ($ROE \ge 20\%$, $D/E \le 0.5$)<br/>$\quad\bullet$ Valuation ($P/E$ relative to sector)<br/>$\quad\bullet$ Momentum (Day % change)<br/>$\quad\bullet$ Volatility Risk (Debt penalty, beta)<br/>4. Java computes unweighted average base score.<br/>5. `AiServiceClient` verifies circuit breaker is `CLOSED` and dispatches `POST http://localhost:9000/score`.<br/>6. Python FastAPI executes rule normalization and returns `{score, label, reasons}`.<br/>7. Java blends scores: $\text{Final} = (\text{Java} \times 0.70) + (\text{Python} \times 0.30)$.<br/>8. Score is categorized into recommendation (`BUY` $\ge 80$, `ACCUMULATE` $\ge 65$, etc.).<br/>9. System synthesizes explainable text summary and returns complete intelligence payload. |
| **Alternative Flows** | **5a. AI Microservice Down / Unresponsive**: `AiServiceClient` catches connection exception, calls `tripCircuit()`, logs warning, and returns `null`. Java falls back to 100% Java-native scoring. System returns HTTP 200 without throwing errors to the user. |

---

#### Use Case Scenario 4: UC-12 Multi-Group Watchlist Creation & Stock Search

| Field | Description |
|:---|:---|
| **Use Case ID** | **UC-12** |
| **Use Case Name** | Create Custom Named Watchlist & Search Stocks |
| **Primary Actor** | Investor |
| **Secondary Actor** | `WatchlistController`, PostgreSQL (`watchlists`, `stocks`) |
| **Pre-Conditions** | User is authenticated. |
| **Post-Conditions** | New watchlist group persisted and populated with selected equity items. |
| **Trigger** | User enters a new group name on the Watchlist page. |
| **Main Success Scenario** | 1. User navigates to `/watchlist`.<br/>2. User types new group name (e.g., `"Green Energy"`) and clicks "Create Watchlist".<br/>3. Backend executes `POST /api/watchlist/{userId}/create?name=Green%20Energy` and inserts group record.<br/>4. UI immediately adds new tab and switches focus to it.<br/>5. User clicks "+ Add Stock" to launch modal.<br/>6. User enters search term `"TATAPOWER"`. Modal live-filters 50 Nifty stocks.<br/>7. User clicks "Add to Watchlist". Backend inserts item into `watchlists` table.<br/>8. Watchlist view re-renders, displaying live price, AI score, and direct Buy/Sell triggers. |
| **Alternative Flows** | **7a. Stock Already in Group**: Database composite unique constraint `(user_id, symbol, watchlist_name)` prevents duplicate insert. UI alerts user: *"Stock already in watchlist"*. |

---

#### Use Case Scenario 5: UC-19 Real-Time Price Alert Configuration & Trigger Evaluation

| Field | Description |
|:---|:---|
| **Use Case ID** | **UC-19** |
| **Use Case Name** | Configure Price Threshold Alert & Evaluate Trigger State |
| **Primary Actor** | Investor |
| **Secondary Actor** | `AlertController`, `MarketSyncService` (WebSocket stream) |
| **Pre-Conditions** | User is authenticated. Stock is an active Nifty 50 equity. |
| **Post-Conditions** | Alert persisted in `price_alerts` and tracked against live market feed. |
| **Trigger** | User submits an alert target on the `/alerts` page. |
| **Main Success Scenario** | 1. User selects stock (e.g., `RELIANCE`), direction (`ABOVE`), and enters target price (e.g. `₹3,100.00`).<br/>2. Frontend sends `POST /api/alerts/{userId}`.<br/>3. Server persists alert record in `price_alerts`.<br/>4. When viewing `/alerts`, server joins `price_alerts` with current price and computes `triggered = (direction == 'ABOVE' && currentPrice >= targetPrice)`.<br/>5. UI displays distance-to-target progress bar and changes status badge to glowing red/green `TRIGGERED` once threshold is crossed. |
| **Alternative Flows** | **1a. Invalid Target**: User enters negative or zero price. Frontend validation prevents submission. |

---

### 5.2 UML Class Diagram Modeling

The Class Diagram illustrates the object-oriented structure of the FinSight AI backend, mapping Controller, Service, Repository, and Model layers with explicit visibility, data types, and relationships.

```mermaid
classDiagram
    direction TB

    %% ── CONTROLLERS ──
    class AuthController {
        -UserRepository userRepository
        -JwtService jwtService
        -PasswordEncoder passwordEncoder
        +login(Map body) ResponseEntity
        +me(Principal principal) ResponseEntity
        +logout() ResponseEntity
    }

    class TradeController {
        -TradeService tradeService
        +buy(TradeRequest request) ApiResponse~Transaction~
        +sell(TradeRequest request) ApiResponse~Transaction~
    }

    class PortfolioController {
        -PortfolioService portfolioService
        -TransactionRepository transactions
        +getPortfolio(String userId) Map~String, Object~
        +getTransactions(String userId) List~Transaction~
    }

    class AIInsightController {
        -AIInsightsService aiInsightsService
        +getInsights(String userId) Map~String, Object~
    }

    class WatchlistController {
        -WatchlistRepository watchlistRepo
        -StockRepository stockRepo
        +getWatchlistNames(String userId) List~String~
        +getWatchlist(String userId, String name) List~Map~
        +addStock(String userId, String symbol, String name) ResponseEntity
        +removeStock(String userId, String symbol, String name) ResponseEntity
        +createGroup(String userId, String name) ResponseEntity
        +deleteGroup(String userId, String name) ResponseEntity
    }

    class AlertController {
        -AlertRepository alertRepository
        -StockRepository stockRepository
        +getAlerts(String userId) List~Map~
        +createAlert(String userId, PriceAlert alert) PriceAlert
        +deleteAlert(Long id) ResponseEntity
    }

    %% ── SERVICES ──
    class TradeService {
        -WalletRepository wallets
        -HoldingRepository holdings
        -TransactionRepository transactions
        -MarketDataService market
        +executeBuy(String userId, String symbol, int quantity) Transaction
        +executeSell(String userId, String symbol, int quantity) Transaction
        -getOrCreateWallet(String userId) Wallet
    }

    class PortfolioService {
        -HoldingRepository holdings
        -WalletRepository wallets
        -MarketDataService market
        +summary(String userId) Map~String, Object~
        -calculateDiversification(int count, double maxAlloc) int
    }

    class AIInsightsService {
        -StockRepository stockRepository
        -AiServiceClient aiServiceClient
        +getInsights(String userId) Map~String, Object~
        -calculateFundamentalScore(Stock s) int
        -calculateValuationScore(Stock s) int
        -calculateMomentumScore(Stock s) int
        -calculateRiskScore(Stock s) int
        -getRecommendation(int score) String
    }

    class AiServiceClient {
        -RestClient restClient
        -boolean available
        -long unavailableSince
        -long CIRCUIT_RESET_MS
        +scoreStock(String sym, double pe, double roe, double de, double mom, double sent) Map
        +analyzeSentiment(String headline) Map
        +healthCheck() boolean
        -tripCircuit() void
        -isAvailable() boolean
    }

    class MarketSyncService {
        -StockRepository stockRepository
        -SimpMessagingTemplate wsTemplate
        -Map~String, Stock~ priceCache
        +broadcastLivePrices() void
        +persistCacheBatch() void
    }

    class JwtService {
        -SecretKey key
        -long expirationMs
        +generateToken(String username, Map claims) String
        +extractUsername(String token) String
        +isValid(String token) boolean
    }

    %% ── REPOSITORIES ──
    class UserRepository {
        <<interface>>
        +findByUsername(String username) Optional~User~
    }
    class WalletRepository {
        <<interface>>
        +findById(String userId) Optional~Wallet~
    }
    class HoldingRepository {
        <<interface>>
        +findByUserId(String userId) List~Holding~
        +findByUserIdAndSymbol(String uid, String sym) Optional~Holding~
    }
    class TransactionRepository {
        <<interface>>
        +findByUserIdOrderByTimestampDesc(String uid) List~Transaction~
    }
    class StockRepository {
        <<interface>>
        +findBySymbol(String symbol) Optional~Stock~
    }
    class WatchlistRepository {
        <<interface>>
        +findByUserIdAndWatchlistName(String uid, String name) List~WatchlistItem~
        +findDistinctWatchlistNamesByUserId(String uid) List~String~
    }
    class AlertRepository {
        <<interface>>
        +findByUserId(String userId) List~PriceAlert~
    }

    %% ── DOMAIN MODELS ──
    class User {
        -Long id
        -String username
        -String password
        -String displayName
        -String email
        -String role
    }

    class Wallet {
        -String userId
        -BigDecimal balance
    }

    class Holding {
        -Long id
        -String userId
        -String symbol
        -BigDecimal quantity
        -BigDecimal averagePrice
    }

    class Transaction {
        -Long id
        -String userId
        -String symbol
        -String transactionType
        -Integer quantity
        -BigDecimal price
        -BigDecimal total
        -LocalDateTime timestamp
    }

    class Stock {
        -Long id
        -String symbol
        -String companyName
        -String sector
        -BigDecimal price
        -BigDecimal changePercent
        -BigDecimal peRatio
        -BigDecimal roe
        -BigDecimal debtToEquity
        -BigDecimal marketCap
        -LocalDateTime updatedAt
    }

    class WatchlistItem {
        -Long id
        -String userId
        -String symbol
        -String watchlistName
    }

    class PriceAlert {
        -Long id
        -String userId
        -String symbol
        -BigDecimal targetPrice
        -String direction
        -boolean active
    }

    %% ── ASSOCIATIONS & DEPENDENCIES ──
    AuthController --> UserRepository
    AuthController --> JwtService
    TradeController --> TradeService
    PortfolioController --> PortfolioService
    AIInsightController --> AIInsightsService
    WatchlistController --> WatchlistRepository
    WatchlistController --> StockRepository
    AlertController --> AlertRepository

    TradeService --> WalletRepository
    TradeService --> HoldingRepository
    TradeService --> TransactionRepository
    PortfolioService --> HoldingRepository
    PortfolioService --> WalletRepository
    AIInsightsService --> StockRepository
    AIInsightsService --> AiServiceClient

    User "1" *-- "1" Wallet : owns
    User "1" o-- "0..*" Holding : possesses
    User "1" o-- "0..*" Transaction : generates
    User "1" o-- "0..*" WatchlistItem : organizes
    User "1" o-- "0..*" PriceAlert : configures
    Stock "1" --o "0..*" Holding : referenced_by
    Stock "1" --o "0..*" WatchlistItem : tracked_in
```

---

### OOP Design Patterns in FinSight AI

1. **Layered (N-Tier) Architecture Pattern**: Strict separation of concerns between Controllers (REST representation), Services (business logic & transaction boundaries), Repositories (ORM abstraction), and Entities (relational schema).
2. **Circuit Breaker Pattern (`AiServiceClient`)**: Protects the core Spring Boot application from downstream Python microservice failures. If HTTP timeouts or errors occur, `tripCircuit()` sets `available = false` and enforces an automated 60-second cooldown timeout before attempting recovery.
3. **Repository Pattern (`JpaRepository`)**: Eliminates boilerplate SQL code, leverages type-safe queries, and encapsulates object persistence behind domain interfaces.
4. **Builder Pattern (Lombok `@Builder`)**: Ensures immutable and readable instantiation of multi-attribute financial entities (`Stock`, `Transaction`, `Holding`, `PriceAlert`).
5. **Data Transfer Object (DTO) Pattern**: Encapsulates external user input (`TradeRequest`, `ApiResponse`) and decouples external API contracts from internal database entities.
6. **Publish-Subscribe / Observer Pattern**: Implemented via Spring STOMP over WebSocket (`SimpMessagingTemplate`), distributing 800ms live ticks from `MarketSyncService` to all subscribed browser clients.

---

### 5.3 UML Activity Diagram Modeling

#### Activity Diagram 1: Paper Trading Order Execution Workflow
Captures the swimlane lifecycle from UI trade modal trigger to atomic PostgreSQL ledger settlement.

```mermaid
sequenceDiagram
    autonumber
    actor Investor as 🧑‍💼 Investor (Client)
    participant UI as 🖥️ TradeModal UI
    participant Auth as 🔐 JwtAuthFilter
    participant Controller as 🎮 TradeController
    participant Service as ⚙️ TradeService (@Transactional)
    participant Cache as 🧠 PriceCache (RAM)
    participant DB as 🗄️ PostgreSQL Ledger

    Investor->>UI: Click "Trade", select BUY, enter Qty (Q)
    UI->>UI: Validate Q > 0, calculate estimated cost
    Investor->>UI: Click "Buy Stock" (Triggers 2-Step Confirmation)
    Investor->>UI: Click "Yes, Confirm Trade"
    UI->>Controller: POST /api/trade/buy (JWT in header)
    Controller->>Auth: Validate JWT & extract userId
    Auth-->>Controller: Authentication verified (ROLE_INVESTOR)
    Controller->>Service: executeBuy(userId, symbol, quantity)
    Service->>Cache: Fetch current live price (P)
    Cache-->>Service: Current market price
    Service->>DB: Query Wallet balance for userId
    DB-->>Service: Wallet(balance)
    
    alt Balance < (P * Q)
        Service-->>Controller: throw RuntimeException("Insufficient funds")
        Controller-->>UI: HTTP 400 Bad Request
        UI-->>Investor: Display Red Error Toast: "Insufficient Funds"
    else Balance >= (P * Q)
        Service->>Service: Calculate new balance = balance - (P * Q)
        Service->>DB: Update Wallet(balance)
        Service->>DB: Query existing Holding(userId, symbol)
        
        alt Existing Holding Found
            Service->>Service: Recalculate Weighted Average Cost:<br/>NewAvg = (OldCost + NewCost) / NewQty
            Service->>DB: Update Holding(quantity, averagePrice)
        else No Existing Holding
            Service->>DB: Insert new Holding(userId, symbol, Q, P)
        end
        
        Service->>DB: Insert Transaction(userId, symbol, BUY, Q, P, total, timestamp)
        DB-->>Service: Transaction Committed (ACID)
        Service-->>Controller: Return Transaction entity
        Controller-->>UI: HTTP 200 OK (Transaction receipt)
        UI-->>Investor: Display Green Success Toast & auto-refresh Portfolio
    end
```

---

#### Activity Diagram 2: Hybrid Explainable AI Scoring & Circuit Breaker Engine
Illustrates the parallel heuristic calculation, external microservice invocation, fault-tolerant circuit breaker decision, and hybrid score blending.

```mermaid
sequenceDiagram
    autonumber
    actor Investor as 🧑‍💼 Investor (Client)
    participant Controller as 🎮 AIInsightController
    participant Service as ⚙️ AIInsightsService
    participant Client as 🛡️ AiServiceClient (Circuit Breaker)
    participant Python as 🤖 Python FastAPI (:9000)
    participant DB as 🗄️ PostgreSQL (stocks)

    Investor->>Controller: GET /api/ai/insights
    Controller->>Service: getInsights(userId)
    Service->>DB: StockRepository.findAll()
    DB-->>Service: List<Stock> (50 Nifty equities)

    loop For each Stock in Nifty 50
        Service->>Service: Calculate Fundamental Score (ROE, D/E)
        Service->>Service: Calculate Valuation Score (P/E relative to sector)
        Service->>Service: Calculate Momentum Score (Day % velocity)
        Service->>Service: Calculate Risk Score (Leverage penalty, beta)
        Service->>Service: Compute Base Java Score = (Fund + Val + Mom + Risk) / 4

        Service->>Client: scoreStock(symbol, pe, roe, de, mom, sent)
        
        alt Circuit Breaker is OPEN (Tripped)
            Client-->>Service: return null (Skip HTTP call)
            Service->>Service: Use 100% Java Base Score
        else Circuit Breaker is CLOSED (Healthy)
            Client->>Python: POST /score {features}
            
            alt Python Responds 200 OK within Timeout
                Python-->>Client: {score: float, label: str, reasons: list}
                Client-->>Service: return Python score Map
                Service->>Service: Hybrid Weighted Blend:<br/>Final = (Java * 0.70) + (Python * 0.30)
            else Python Down / Network Timeout
                Python--xClient: Connection Refused / Timeout
                Client->>Client: tripCircuit() (Mark unavailable for 60s)
                Client-->>Service: return null
                Service->>Service: Fallback: Use 100% Java Base Score
            end
        end

        Service->>Service: Classify Recommendation (BUY, ACCUMULATE, HOLD, WATCH, AVOID)
        Service->>Service: Synthesize natural-language explainable summary
    end

    Service->>Service: Compute overall market sentiment (Very Bullish to Bearish)
    Service-->>Controller: Return complete 50-stock AI payload
    Controller-->>Investor: HTTP 200 OK (Render AI Insights Lab)
```

---

## 6. 🧪 Testing Strategy & Validation Matrix

| Test ID | Component / Flow | Test Description | Expected Result | Actual Outcome | Status |
|:---|:---|:---|:---|:---|:---|
| **TC-01** | `AuthController` | Submit valid credentials (`demo-user` / `finsight2026`). | HTTP 200 with JWT signed token and user profile. | Token returned; parsed claims verify `ROLE_INVESTOR`. | **PASS** |
| **TC-02** | `JwtAuthFilter` | Discard bearer header and request `/api/portfolio/demo-user`. | HTTP 401 Unauthorized error response. | Blocked by filter; HTTP 401 dispatched. | **PASS** |
| **TC-03** | `TradeService` | Execute BUY with insufficient balance (order > ₹10L). | Execution rejected with `RuntimeException`. No DB changes. | HTTP 400 with `"Insufficient funds"`; balance intact. | **PASS** |
| **TC-04** | `TradeService` | Buy shares of already held stock at different price. | Weighted average cost recalculated accurately. | Avg price matches mathematical formula. | **PASS** |
| **TC-05** | `MarketSyncService`| WebSocket subscriber listening on `/topic/prices`. | Receives 50-stock tick batch every 800ms. | STOMP frames delivered consistently with sub-50ms render. | **PASS** |
| **TC-06** | `AiServiceClient` | Stop Python microservice and call `/api/ai/insights`. | Circuit breaker trips; Java fallback produces valid scores. | HTTP 200 returned with Java fallback; zero user disruption. | **PASS** |
| **TC-07** | `WatchlistController`| Add duplicate stock to named watchlist. | Database unique constraint prevents duplicate insertion. | Duplicate ignored or rejected cleanly. | **PASS** |

---

## 7. 🚀 Mid-Term Milestones Accomplished & Future Roadmap

### Accomplished Milestones (Sprint 1 to 4)
- [x] Full relational database architecture in PostgreSQL with Docker Compose support.
- [x] Spring Security 6 stateless JWT authentication and BCrypt password encryption.
- [x] High-frequency (800ms) WebSocket live market streaming with client-side SockJS connection.
- [x] Atomic paper trading engine with 2-step order confirmation safeguard and cost averaging.
- [x] Arbitrary multi-group watchlists with live stock lookup modal and instant order triggers.
- [x] Hybrid explainable AI scoring engine with circuit breaker fallback.
- [x] Complete UI/UX redesign featuring dark OLED theme, glassmorphic panels, and animated feedback.

### Future Scope (End-Term Roadmap)
- **Advanced NLP Integration**: Integrate HuggingFace FinBERT transformers for deep multi-article financial news sentiment analysis.
- **Backtesting Simulator**: Allow users to backtest historical algorithmic trading rules over 5-year historical Nifty tick data.
- **Automated SIPs (Systematic Investment Plans)**: Implement scheduled recurring paper purchases for dollar-cost averaging.
- **Exportable PDF Tax & P&L Statements**: Automated generation of capital gains audit statements.

---

## 8. 📁 Draw.io Diagram Artifact Instructions

All three UML diagrams documented in this report have been bundled into a production-ready, multi-page `.drawio` XML file located at:

```text
Project Repository Path: docs/FinSight_UML_Diagrams.drawio
Artifact Directory Path: C:\Users\HP\.gemini\antigravity\brain\d59788b8-52c2-4c25-9657-8a5e6f727e22\FinSight_UML_Diagrams.drawio
```

### How to Open and View the Diagrams:
1. Navigate to [draw.io](https://app.diagrams.net/) (or diagrams.net) in any web browser.
2. Click **Open Existing Diagram**.
3. Select `FinSight_UML_Diagrams.drawio` from `docs/` or your downloaded files.
4. The diagram contains **4 dedicated pages** (tabs at the bottom of the draw.io editor):
   - **Tab 1: `1. Use Case Diagram`**: UML Use Case diagram with all actors, 8 subsystem boundaries, and 23 use cases.
   - **Tab 2: `2. Class Diagram`**: UML Class diagram showing Controllers, Services, Repositories, Domain Entities, and relationships.
   - **Tab 3: `3. Activity - Paper Trading`**: Multi-swimlane activity diagram for the paper trading workflow.
   - **Tab 4: `4. Activity - AI Scoring & Circuit Breaker`**: Multi-swimlane activity diagram for the hybrid AI scoring engine.
5. You can export individual pages as high-resolution PNG, SVG, or PDF for presentation slides or print submissions via **File → Export as**.
