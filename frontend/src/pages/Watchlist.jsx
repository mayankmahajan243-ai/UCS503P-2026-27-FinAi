import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  getWatchlistNames,
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  createWatchlistGroup,
  deleteWatchlistGroup
} from "../api";
import SectionHeader from "../components/SectionHeader";
import TradeModal from "../components/TradeModal";
import { toast } from "../components/Toast";
import { getSectorColor, formatINR } from "../utils/marketFormat";
import {
  Plus,
  Trash2,
  RefreshCw,
  Search,
  Eye,
  TrendingUp,
  TrendingDown,
  Layers,
  X,
  Check,
  Zap,
  BarChart2,
  FolderPlus
} from "lucide-react";

const fmt = formatINR;

export default function Watchlist({
  prices = {},
  allStocks = [],
  walletBal = 1000000,
  userId = "demo-user",
  onTradeSuccess
}) {
  const [watchlistNames, setWatchlistNames] = useState(["Default"]);
  const [activeTab, setActiveTab]           = useState("Default");
  const [watchlist, setWatchlist]           = useState([]);
  const [loading, setLoading]               = useState(true);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery]       = useState("");
  const [newListName, setNewListName]       = useState("");
  const [creatingList, setCreatingList]     = useState(false);
  const [trade, setTrade]                   = useState(null); // { stock, mode: 'BUY' | 'SELL' }

  // 1. Fetch available watchlist group names
  const loadNames = useCallback(async () => {
    try {
      const names = await getWatchlistNames(userId);
      if (Array.isArray(names) && names.length > 0) {
        setWatchlistNames(names);
        if (!names.includes(activeTab)) {
          setActiveTab(names[0]);
        }
      }
    } catch (err) {
      console.warn("Could not load watchlist names, using Default:", err);
    }
  }, [userId, activeTab]);

  // 2. Fetch stocks in currently active watchlist
  const loadItems = useCallback(async (listName = activeTab) => {
    setLoading(true);
    try {
      const data = await getWatchlist(userId, listName);
      setWatchlist(Array.isArray(data) ? data : []);
    } catch (e) {
      toast(e.message || "Failed to load watchlist", "error");
    } finally {
      setLoading(false);
    }
  }, [userId, activeTab]);

  useEffect(() => {
    loadNames();
  }, [loadNames]);

  useEffect(() => {
    loadItems(activeTab);
  }, [activeTab, loadItems]);

  // Handle adding stock to active watchlist
  const handleAdd = async (symbol) => {
    try {
      await addToWatchlist(userId, symbol, activeTab);
      toast(`${symbol} added to "${activeTab}"`);
      await loadItems(activeTab);
    } catch (e) {
      toast(e?.response?.data?.message || e.message, "error");
    }
  };

  // Handle removing stock from active watchlist
  const handleRemove = async (symbol) => {
    try {
      await removeFromWatchlist(userId, symbol, activeTab);
      toast(`${symbol} removed from "${activeTab}"`);
      await loadItems(activeTab);
    } catch (e) {
      toast(e?.response?.data?.message || e.message, "error");
    }
  };

  // Handle creating a new named watchlist group
  const handleCreateGroup = async (e) => {
    e?.preventDefault();
    const name = newListName.trim();
    if (!name) {
      toast("Please enter a watchlist name", "warning");
      return;
    }
    try {
      await createWatchlistGroup(userId, name);
      toast(`Watchlist "${name}" created!`);
      setNewListName("");
      setCreatingList(false);
      await loadNames();
      setActiveTab(name);
    } catch (e) {
      toast(e?.response?.data?.message || e.message, "error");
    }
  };

  // Handle deleting a watchlist group
  const handleDeleteGroup = async (name) => {
    if (name === "Default") {
      if (!window.confirm("Are you sure you want to clear all stocks in the Default Watchlist?")) return;
    } else {
      if (!window.confirm(`Are you sure you want to delete the "${name}" watchlist?`)) return;
    }
    try {
      await deleteWatchlistGroup(userId, name);
      toast(`Watchlist "${name}" ${name === "Default" ? "cleared" : "deleted"}`);
      const updated = watchlistNames.filter(n => n !== name);
      setWatchlistNames(updated.length > 0 ? updated : ["Default"]);
      setActiveTab(updated.length > 0 ? updated[0] : "Default");
    } catch (e) {
      toast(e?.response?.data?.message || e.message, "error");
    }
  };

  // Filtered search stocks across universe
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allStocks.slice(0, 10);
    return allStocks.filter(s =>
      (s.symbol || "").toLowerCase().includes(q) ||
      (s.companyName || "").toLowerCase().includes(q) ||
      (s.sector || "").toLowerCase().includes(q)
    );
  }, [allStocks, searchQuery]);

  const activeSymbols = useMemo(() => new Set(watchlist.map(w => w.symbol)), [watchlist]);

  // Statistics for current watchlist
  const stats = useMemo(() => {
    if (watchlist.length === 0) return null;
    let topGainer = null;
    let topLoser = null;
    let totalScore = 0;
    let scoreCount = 0;

    watchlist.forEach(s => {
      const live = prices[s.symbol];
      const chg = Number(live?.changePercent ?? s.changePercent ?? 0);
      const score = s.aiScore != null ? Number(s.aiScore) : null;

      if (score != null) {
        totalScore += score;
        scoreCount++;
      }

      if (!topGainer || chg > topGainer.chg) {
        topGainer = { symbol: s.symbol, chg };
      }
      if (!topLoser || chg < topLoser.chg) {
        topLoser = { symbol: s.symbol, chg };
      }
    });

    return {
      count: watchlist.length,
      avgScore: scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0,
      topGainer,
      topLoser
    };
  }, [watchlist, prices]);

  return (
    <div className="page watchlist-page">

      {/* ── Page Header & Controls ── */}
      <div className="page-header-row">
        <SectionHeader
          title="Watchlists"
          subtitle="Organize and track multiple portfolios with real-time 800ms market sync"
        />

        <div className="watchlist-toolbar">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setSearchModalOpen(true)}
          >
            <Search size={15} /> Search & Add Stock
          </button>
          <button
            type="button"
            className="refresh-button"
            onClick={() => { loadNames(); loadItems(activeTab); }}
            title="Refresh active watchlist"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* ── Infinite Watchlist Tabs Strip ── */}
      <div className="panel watchlist-tabs-panel">
        <div className="watchlist-tabs-scroll">
          <div className="watchlist-tabs-list">
            {watchlistNames.map(name => {
              const isActive = name === activeTab;
              return (
                <div
                  key={name}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveTab(name)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveTab(name); } }}
                  className={`watchlist-tab ${isActive ? "active" : ""}`}
                >
                  <Layers size={13} />
                  <span>{name}</span>
                  {isActive && watchlist.length > 0 && (
                    <span className="watchlist-tab-count">{watchlist.length}</span>
                  )}
                  {name !== "Default" && isActive && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDeleteGroup(name); }}
                      title={`Delete "${name}" watchlist`}
                      aria-label={`Delete ${name} watchlist`}
                      className="watchlist-tab-del"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}

            {/* Create New Watchlist Button / Inline Input */}
            {creatingList ? (
              <form onSubmit={handleCreateGroup} className="watchlist-create-form">
                <input
                  type="text"
                  placeholder="List name (e.g. EV & Solar)"
                  value={newListName}
                  onChange={e => setNewListName(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="watchlist-create-confirm" aria-label="Save watchlist">
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => { setCreatingList(false); setNewListName(""); }}
                  className="watchlist-create-cancel"
                  aria-label="Cancel creating watchlist"
                >
                  <X size={14} />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreatingList(true)}
                className="watchlist-new-btn"
              >
                <FolderPlus size={14} /> + New Watchlist
              </button>
            )}
          </div>
        </div>

        {/* ── Quick Stats Bar (if active watchlist has stocks) ── */}
        {stats && (
          <div className="watchlist-stats-bar">
            <div className="watchlist-stat-item">
              <BarChart2 size={15} className="accent-teal" />
              <span>Tracking: <b>{stats.count} Stocks</b></span>
            </div>
            <div className="watchlist-stat-item">
              <Zap size={15} className="accent-amber" />
              <span>Avg AI Score: <b className="accent-teal">{stats.avgScore}/100</b></span>
            </div>
            {stats.topGainer && (
              <div className="watchlist-stat-item">
                <TrendingUp size={15} className="positive" />
                <span>Top Gainer: <b>{stats.topGainer.symbol}</b> <span className="positive mono">+{stats.topGainer.chg.toFixed(2)}%</span></span>
              </div>
            )}
            {stats.topLoser && (
              <div className="watchlist-stat-item">
                <TrendingDown size={15} className="negative" />
                <span>Top Lag: <b>{stats.topLoser.symbol}</b> <span className="negative mono">{stats.topLoser.chg.toFixed(2)}%</span></span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Watchlist Content / Table ── */}
      {loading ? (
        <div className="panel empty-state">
          <RefreshCw size={28} className="spin accent-teal" />
          <p>Syncing "{activeTab}" live prices…</p>
        </div>
      ) : watchlist.length === 0 ? (
        <div className="panel empty-state">
          <div className="watchlist-empty-icon">
            <Eye size={28} />
          </div>
          <h3>"{activeTab}" Watchlist is Empty</h3>
          <p>
            Add high-conviction Nifty 50 stocks to this watchlist to track price ticks and execute paper trades.
          </p>
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            className="btn-primary"
          >
            <Plus size={15} /> Search & Add Stock
          </button>
        </div>
      ) : (
        <section className="panel watchlist-table-panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Company & Sector</th>
                  <th>Live Price</th>
                  <th>Day Change</th>
                  <th>AI Score</th>
                  <th>AI Verdict</th>
                  <th style={{ textAlign: "right" }}>Paper Trade Actions</th>
                </tr>
              </thead>
              <tbody>
                {watchlist.map(s => {
                  if (!s.symbol || s.symbol === "_INIT_") return null;
                  const live = prices[s.symbol];
                  const price = live?.price ?? s.price ?? 0;
                  const chg   = live?.changePercent ?? s.changePercent ?? 0;
                  const up    = Number(chg) >= 0;
                  const score = s.aiScore ?? 0;
                  const sector = s.sector || "General";
                  const scoreCls = score >= 75 ? "score-excellent" : score >= 60 ? "score-good" : score >= 45 ? "score-medium" : "score-low";
                  const recUpper = (s.recommendation || "").toUpperCase();
                  const recCls = recUpper.includes("BUY") ? "ai-buy" : recUpper.includes("HOLD") ? "ai-hold" : "ai-neutral";

                  return (
                    <tr key={s.symbol}>
                      <td>
                        <div className="stock-name-cell">
                          <div className="stock-avatar small" style={{ background: getSectorColor(sector) }}>
                            {s.symbol.slice(0, 2)}
                          </div>
                          <strong>{s.symbol}</strong>
                        </div>
                      </td>
                      <td>
                        <div className="stock-name-cell">
                          <div>
                            <strong>{s.companyName || s.symbol}</strong>
                            <small>{sector}</small>
                          </div>
                        </div>
                      </td>
                      <td className="price-cell">{fmt(price)}</td>
                      <td className={`mono ${up ? "positive" : "negative"}`}>
                        {up ? "▲ +" : "▼ "}{Number(chg).toFixed(2)}%
                      </td>
                      <td>
                        <span className={`table-score ${scoreCls}`}>{score}</span>
                      </td>
                      <td>
                        <span className={`recommendation-badge small ${recCls}`}>
                          {s.recommendation || "BUY"}
                        </span>
                      </td>
                      <td>
                        <div className="action-btns" style={{ justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="btn-buy-sm"
                            onClick={() => setTrade({ stock: { ...s, price }, mode: "BUY" })}
                            title={`Buy ${s.symbol}`}
                          >
                            <TrendingUp size={12} /> Buy
                          </button>
                          <button
                            type="button"
                            className="btn-sell-sm"
                            onClick={() => setTrade({ stock: { ...s, price }, mode: "SELL" })}
                            title={`Sell ${s.symbol}`}
                          >
                            <TrendingDown size={12} /> Sell
                          </button>
                          <button
                            type="button"
                            className="btn-icon-danger"
                            title={`Remove from ${activeTab}`}
                            aria-label={`Remove ${s.symbol} from ${activeTab}`}
                            onClick={() => handleRemove(s.symbol)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ── Search & Add Stocks Modal ── */}
      {searchModalOpen && (
        <div
          className="modal-overlay"
          onClick={e => e.target === e.currentTarget && setSearchModalOpen(false)}
        >
          <div className="watchlist-modal">
            <div className="watchlist-modal-head">
              <div>
                <h3>
                  <Search size={16} />
                  Add Stocks to "{activeTab}"
                </h3>
                <p>Search across 50 Nifty universe equities</p>
              </div>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="icon-btn"
                aria-label="Close stock search"
              >
                <X size={17} />
              </button>
            </div>

            {/* Search Input */}
            <div className="watchlist-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search by symbol (e.g. INFY), company or sector..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery("")} className="modal-close" aria-label="Clear search">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Search Results List */}
            <div className="watchlist-search-list">
              {searchResults.length > 0 ? (
                searchResults.map(s => {
                  const already = activeSymbols.has(s.symbol);
                  const live = prices[s.symbol];
                  const price = live?.price ?? s.price ?? 0;
                  const chg   = live?.changePercent ?? s.changePercent ?? 0;
                  const up    = Number(chg) >= 0;
                  const score = s.aiScore ?? 0;

                  return (
                    <div key={s.symbol} className="watchlist-search-row">
                      <div className="stock-name-cell">
                        <div className="stock-avatar small" style={{ background: getSectorColor(s.sector) }}>
                          {s.symbol.slice(0, 2)}
                        </div>
                        <div>
                          <strong>
                            {s.symbol}{" "}
                            {score > 0 && <span className="accent-teal mono" style={{ fontSize: 10 }}>AI:{score}</span>}
                          </strong>
                          <small>{s.companyName} · {s.sector}</small>
                        </div>
                      </div>

                      <div className="action-btns">
                        <div style={{ textAlign: "right", marginRight: 6 }}>
                          <div className="price-cell" style={{ fontSize: 13 }}>{fmt(price)}</div>
                          <div className={`mono ${up ? "positive" : "negative"}`} style={{ fontSize: 11 }}>
                            {up ? "+" : ""}{Number(chg).toFixed(2)}%
                          </div>
                        </div>

                        <button
                          type="button"
                          className="watchlist-add-btn"
                          disabled={already}
                          onClick={() => handleAdd(s.symbol)}
                        >
                          {already ? <><Check size={12} /> Added</> : <><Plus size={12} /> Add</>}
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="search-empty">
                  No stocks match "{searchQuery}". Try searching for another ticker.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Trade Modal (Buy/Sell execution) ── */}
      {trade && (
        <TradeModal
          stock={trade.stock}
          mode={trade.mode}
          livePrice={prices[trade.stock.symbol]?.price ?? trade.stock.price}
          walletBalance={walletBal}
          userId={userId}
          onClose={() => setTrade(null)}
          onSuccess={() => {
            toast(`Successfully executed ${trade.mode} order for ${trade.stock.symbol}!`);
            setTrade(null);
            onTradeSuccess?.();
          }}
        />
      )}

    </div>
  );
}
