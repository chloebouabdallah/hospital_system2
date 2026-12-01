import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const CSS = `
.arv-page { display: flex; flex-direction: column; gap: 22px; }

.arv-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
}
.arv-header h1 {
  font-family: var(--font-head);
  font-size: 28px;
  margin: 0 0 4px;
  letter-spacing: -0.02em;
}
.arv-sub { color: var(--mut); font-size: 14px; margin: 0; }

.arv-toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.arv-filter {
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--mut);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.arv-filter:hover { background: var(--soft); color: var(--ink); }
.arv-filter.is-active {
  background: var(--grad);
  color: #fff;
  border-color: transparent;
}

.arv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.arv-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: box-shadow 0.15s, opacity 0.15s;
}
.arv-card:hover { box-shadow: 0 12px 28px #7b5cf015; }
.arv-card.is-hidden { opacity: 0.6; }

.arv-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.arv-stars {
  display: flex;
  gap: 2px;
  font-size: 18px;
  line-height: 1;
  color: #f59e0b;
}
.arv-star-empty { color: #d1d5db; }

.arv-status {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.arv-status-visible { background: #dcfce7; color: #166534; }
.arv-status-hidden  { background: #f1f5f9; color: #64748b; }

.arv-comment {
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink);
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.arv-comment-empty {
  font-style: italic;
  color: var(--mut);
}

.arv-meta {
  font-size: 12px;
  color: var(--mut);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.arv-meta b { color: var(--ink); font-weight: 600; }

.arv-actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.arv-actions .btn { padding: 6px 14px; font-size: 13px; }
.btn-danger {
  color: #dc2626;
  border-color: #fecaca;
  background: #fff;
}
.btn-danger:hover { background: #fef2f2; }

.arv-hidden-info {
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
  background: #f1f5f9;
  border-radius: 10px;
  padding: 8px 12px;
}
.arv-hidden-info b { color: #334155; }

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: #0e1a3380;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 100;
  backdrop-filter: blur(3px);
}
.modal {
  background: var(--card);
  border-radius: 18px;
  width: 100%;
  max-width: 480px;
  box-shadow: 0 30px 60px #00000030;
  overflow: hidden;
}
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid var(--line);
}
.modal-head h2 { font-family: var(--font-head); font-size: 18px; margin: 0; }
.modal-close {
  background: none; border: none;
  font-size: 24px; line-height: 1;
  color: var(--mut); cursor: pointer; padding: 0 4px;
}
.modal-body { padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 12px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }

.arv-quote {
  font-size: 13px;
  color: var(--mut);
  border-left: 3px solid var(--line);
  padding-left: 10px;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.arv-reason {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  color: var(--ink);
}
.arv-reason.is-selected { border-color: var(--p); background: #008cfd0d; }
.arv-reason input { accent-color: var(--p); }
.arv-note { font-size: 12px; color: var(--mut); margin: 0; line-height: 1.5; }
.arv-error { font-size: 13px; color: #b91c1c; margin: 0; }

.arv-state {
  padding: 60px 40px;
  text-align: center;
  color: var(--mut);
  font-size: 15px;
}

@media (max-width: 800px) {
  .arv-page { gap: 18px; }
  .arv-header h1 { font-size: 25px; }
  .arv-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .arv-card { padding: 16px; gap: 10px; border-radius: 15px; }
  .arv-card-head { gap: 8px; }
  .arv-stars { font-size: 15px; }
  .arv-status { padding: 3px 7px; font-size: 9px; }
  .arv-comment { font-size: 13px; line-height: 1.5; }
  .arv-meta { font-size: 11px; overflow-wrap: anywhere; }
  .arv-actions .btn { padding: 6px 10px; font-size: 12px; }
  .arv-filter { padding: 7px 12px; font-size: 12px; }
}

@media (max-width: 380px) {
  .arv-grid { gap: 8px; }
  .arv-card { padding: 11px; gap: 8px; }
  .arv-card-head { flex-wrap: wrap; }
  .arv-stars { font-size: 13px; }
  .arv-status { font-size: 8px; }
  .arv-comment { font-size: 12px; }
  .arv-meta { font-size: 10px; }
  .arv-actions .btn { width: 100%; padding: 6px 5px; font-size: 11px; }
}
`;

// same list as backend/src/config/reviewReasons.js (used if loading it fails)
const DEFAULT_REASONS = {
  offensive: 'Offensive language',
  private_info: 'Personal or private information',
  spam: 'Spam or fake review',
  off_topic: 'Not about the visit',
};

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [reasons, setReasons] = useState(DEFAULT_REASONS);
  const [hideTarget, setHideTarget] = useState(null); // review being hidden
  const [reason, setReason] = useState('');
  const [hideError, setHideError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAllReviews();
      setReviews(res.reviews || []);
    } catch (err) {
      setError(err.data?.error || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    api.getHideReasons()
      .then((r) => r.reasons && setReasons(r.reasons))
      .catch(() => {}); // keep the built-in list
  }, []);

  function openHide(review) {
    setHideTarget(review);
    setReason('');
    setHideError('');
  }

  function closeHide() {
    if (busyId) return;
    setHideTarget(null);
  }

  async function confirmHide(e) {
    e.preventDefault();
    if (!reason) {
      setHideError('Please choose a reason.');
      return;
    }
    setBusyId(hideTarget.id);
    try {
      await api.hideReview(hideTarget.id, true, reason);
      setHideTarget(null);
      await load();
    } catch (err) {
      setHideError(err.data?.error || 'Could not hide the review.');
    } finally {
      setBusyId(null);
    }
  }

  async function unhide(review) {
    if (!confirm('Show this review to everyone again?')) return;
    setBusyId(review.id);
    try {
      await api.hideReview(review.id, false);
      await load();
    } catch (err) {
      alert(err.data?.error || 'Could not update review.');
    } finally {
      setBusyId(null);
    }
  }

  function formatDate(value) {
    return new Date(value).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  const visible = reviews.filter((r) => {
    if (filter === 'all') return true;
    return r.status === filter;
  });

  const hiddenCount = reviews.filter((r) => r.status === 'hidden').length;

  const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'visible', label: 'Visible' },
    { key: 'hidden', label: 'Hidden' },
  ];

  return (
    <div className="arv-page">
      <style>{CSS}</style>

      <header className="arv-header">
        <div>
          <h1>Reviews</h1>
          <p className="arv-sub">
            {reviews.length} review{reviews.length === 1 ? '' : 's'}
            {hiddenCount > 0 && ` · ${hiddenCount} hidden`}
          </p>
        </div>
      </header>

      <div className="arv-toolbar">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`arv-filter${filter === f.key ? ' is-active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <div className="arv-state">Loading…</div>}
      {error && <div className="arv-state">{error}</div>}
      {!loading && !error && visible.length === 0 && (
        <div className="arv-state">
          {filter === 'all' ? 'No reviews yet.' : `No ${filter} reviews.`}
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="arv-grid">
          {visible.map((r) => (
            <article
              key={r.id}
              className={`arv-card${r.status === 'hidden' ? ' is-hidden' : ''}`}
            >
              <div className="arv-card-head">
                <div className="arv-stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={n <= r.rating ? '' : 'arv-star-empty'}>★</span>
                  ))}
                </div>
                <span className={`arv-status arv-status-${r.status}`}>{r.status}</span>
              </div>

              {r.comment ? (
                <p className="arv-comment">{r.comment}</p>
              ) : (
                <p className="arv-comment arv-comment-empty">No comment</p>
              )}

              <div className="arv-meta">
                <div>
                  <b>{r.patient?.name ?? 'Unknown patient'}</b> on{' '}
                  <b>{r.doctor?.name ?? 'Unknown doctor'}</b>
                </div>
                {r.doctor?.specialty && <div>{r.doctor.specialty}</div>}
                <div>{formatDate(r.createdAt)}</div>
              </div>

              {r.status === 'hidden' && (
                <div className="arv-hidden-info">
                  <b>Reason:</b> {r.hiddenReasonLabel || 'No reason recorded'}
                  {r.hiddenBy && <> · by {r.hiddenBy}</>}
                  {r.hiddenAt && <> · {formatDate(r.hiddenAt)}</>}
                </div>
              )}

              <div className="arv-actions">
                <button
                  className={`btn ${r.status === 'visible' ? 'btn-danger' : ''}`}
                  disabled={busyId === r.id}
                  onClick={() => (r.status === 'visible' ? openHide(r) : unhide(r))}
                >
                  {r.status === 'visible' ? 'Hide review' : 'Unhide review'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {hideTarget && (
        <div className="modal-backdrop" onClick={closeHide}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <header className="modal-head">
              <h2>Hide review</h2>
              <button className="modal-close" onClick={closeHide} aria-label="Close">×</button>
            </header>
            <form className="modal-body" onSubmit={confirmHide}>
              {hideTarget.comment && <p className="arv-quote">{hideTarget.comment}</p>}

              {Object.entries(reasons).map(([key, label]) => (
                <label key={key} className={`arv-reason${reason === key ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="hide-reason"
                    value={key}
                    checked={reason === key}
                    onChange={() => { setReason(key); setHideError(''); }}
                  />
                  {label}
                </label>
              ))}

              <p className="arv-note">
                Honest reviews stay visible, even negative ones. Only hide a review for one of
                these reasons. The reason, your name and the date are saved.
              </p>
              {hideError && <p className="arv-error">{hideError}</p>}

              <div className="modal-actions">
                <button type="button" className="btn" onClick={closeHide} disabled={!!busyId}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger" disabled={!!busyId}>
                  {busyId ? 'Hiding…' : 'Hide review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}