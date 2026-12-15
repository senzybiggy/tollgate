import { useCallback, useEffect, useState } from 'react';

const explorerTx = (hash) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
const short = (s, n = 10) => (s && s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-6)}` : s);

function useRoute() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((to) => {
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo(0, 0);
  }, []);
  return [path, navigate];
}

async function api(path, options) {
  const res = await fetch(path, { headers: { 'content-type': 'application/json' }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function Transcript({ lines, running }) {
  if (!lines.length && !running) return null;
  return (
    <div className="transcript" aria-live="polite">
      {lines.map((l, i) => (
        <div key={i} className="tline">
          <span className="tstep">{l.step}</span> {l.detail}
        </div>
      ))}
      {running && <div className="tline"><span className="tstep">…</span> buyer agent working (testnet settlement takes a few seconds)</div>}
    </div>
  );
}

function RunAgent({ tollId, onDone, label = 'Run buyer agent' }) {
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function run() {
    setRunning(true);
    setLines([]);
    setResult(null);
    setError('');
    try {
      const data = await api(`/api/simulate/${tollId}`, { method: 'POST' });
      setLines(data.transcript || []);
      setResult(data);
      onDone?.(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <button className="btn primary" onClick={run} disabled={running}>
        {running ? 'Buyer agent running…' : label}
      </button>
      {error && <p className="error">{error}</p>}
      <Transcript lines={lines} running={running} />
      {result?.txHash && (
        <p className="ok">
          Settled on Stellar testnet:{' '}
          <a href={explorerTx(result.txHash)} target="_blank" rel="noreferrer">{short(result.txHash, 14)}</a>
        </p>
      )}
      {result?.content?.unlocked && (
        <pre className="content-box">{JSON.stringify(result.content, null, 2)}</pre>
      )}
    </div>
  );
}

function CreateToll({ demo, navigate, onCreated }) {
  const [form, setForm] = useState({ title: '', url: '', price: '0.05', payee: '' });
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('/tolls', {
        method: 'POST',
        body: JSON.stringify({ ...form, payee: form.payee || demo?.seller || '' }),
      });
      setCreated(data);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Create a toll</h2>
      <label>What are you selling per call?
        <input value={form.title} onChange={set('title')} placeholder="e.g. Lagos traffic dataset — per-call API" required />
      </label>
      <label>Your endpoint / content URL
        <input value={form.url} onChange={set('url')} placeholder="https://your-api.example.com/data" />
      </label>
      <div className="row">
        <label>Price per call ({demo?.currency || 'XLM'}, testnet)
          <input value={form.price} onChange={set('price')} inputMode="decimal" required />
        </label>
        <label>Payee Stellar address (G…)
          <input value={form.payee} onChange={set('payee')} placeholder={demo?.seller ? `demo seller ${short(demo.seller)}` : 'G…'} />
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create toll link'}</button>
      {created && (
        <div className="ok-box">
          <p>Toll live: <code>{window.location.origin}{created.tollUrl}</code></p>
          <button type="button" className="btn" onClick={() => navigate(created.pageUrl)}>Open toll page</button>{' '}
          <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(`${window.location.origin}${created.tollUrl}`)}>Copy agent link</button>
        </div>
      )}
    </form>
  );
}

function TollList({ tolls, navigate }) {
  if (!tolls.length) return <p className="muted">No tolls yet — create the first one above.</p>;
  return (
    <div className="grid">
      {tolls.map((t) => (
        <div className="card toll-card" key={t.id}>
          <h3>{t.title}</h3>
          <p className="price">{t.price} {t.currency} <span className="muted">/ call · testnet</span></p>
          <p className="muted">{t.calls} paid calls · {t.earnings} {t.currency} earned · {t.attempts} unpaid challenges</p>
          <button className="btn" onClick={() => navigate(`/toll/${t.id}`)}>Open toll</button>
        </div>
      ))}
    </div>
  );
}

function Home({ demo, navigate }) {
  const [tolls, setTolls] = useState([]);
  const refresh = useCallback(() => api('/api/tolls').then((d) => setTolls(d.tolls)).catch(() => {}), []);
  useEffect(() => { refresh(); }, [refresh]);
  return (
    <main>
      <section className="hero">
        <p className="eyebrow">Stellar testnet · Machine Payments Protocol (MPP) charge mode</p>
        <h1>Agents can’t fill in signup forms.<br />Charge them per call instead.</h1>
        <p className="lede">
          Tollgate turns any API or content link into a pay-per-call tollbooth in under a minute.
          An AI agent hits your link, gets an HTTP 402 challenge, pays on Stellar, and unlocks the
          content — no account, no API key, no facilitator. You watch calls and earnings land on the dashboard.
        </p>
        <div className="flow" aria-label="How Tollgate works">
          <span>Agent hits link</span><i>→</i><span className="flow-402">HTTP 402</span><i>→</i>
          <span>Pays on Stellar</span><i>→</i><span className="flow-ok">200 · unlocked</span>
        </div>
        <div className="hero-actions">
          <button className="btn primary" onClick={() => document.getElementById('create')?.scrollIntoView({ behavior: 'smooth' })}>Create a toll</button>
          <button className="btn" onClick={() => navigate('/dashboard')}>Seller dashboard</button>
        </div>
      </section>
      <div id="create"><CreateToll demo={demo} navigate={navigate} onCreated={refresh} /></div>
      <h2 className="section">Live tolls</h2>
      <TollList tolls={tolls} navigate={navigate} />
    </main>
  );
}

function TollPage({ id, demo, navigate }) {
  const [toll, setToll] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const refresh = useCallback(() => {
    api(`/api/tolls/${id}`).then((d) => setToll(d.toll)).catch((e) => setError(e.message));
  }, [id]);
  useEffect(() => { refresh(); }, [refresh]);

  if (error) return <main><p className="error">{error}</p><button className="btn" onClick={() => navigate('/')}>Back home</button></main>;
  if (!toll) return <main><p className="muted">Loading toll…</p></main>;

  const agentUrl = `${window.location.origin}/t/${toll.id}`;
  const curl = `curl -i ${agentUrl}\n# → HTTP 402 + WWW-Authenticate: Payment … (MPP challenge)\n# An MPP client (e.g. @stellar/mpp charge client) pays the\n# Soroban SAC transfer on Stellar testnet and retries automatically.`;
  const copy = (text, label) => navigator.clipboard.writeText(text).then(() => setCopied(label));

  return (
    <main>
      <button className="btn ghost" onClick={() => navigate('/')}>← All tolls</button>
      <section className="card">
        <p className="eyebrow">Pay-per-call toll · Stellar testnet</p>
        <h1 className="toll-title">{toll.title}</h1>
        <p className="price big">{toll.price} {toll.currency} <span className="muted">per call</span></p>
        <p className="muted">Payee: <code>{toll.payee}</code>{toll.url && <> · Seller endpoint: {toll.url}</>}</p>
        <p className="muted">{toll.calls} paid calls · {toll.earnings} {toll.currency} earned · {toll.attempts} unpaid 402 challenges issued</p>
      </section>

      <section className="card">
        <h2>Pay as a human (demo wallet)</h2>
        <p>
          This demo pays with Tollgate’s built-in testnet buyer wallet
          {demo?.buyer && <> (<code>{short(demo.buyer)}</code>)</>} — real testnet settlement,
          worthless test funds. In production a human would pay from their own Stellar wallet;
          the 402 → pay → unlock flow is identical.
        </p>
        <RunAgent tollId={toll.id} onDone={refresh} label={`Pay ${toll.price} ${toll.currency} with demo wallet & unlock`} />
      </section>

      <section className="card">
        <h2>Pay as an agent</h2>
        <p>Point any MPP-capable agent at the toll link. Unpaid requests get a 402 challenge; the agent pays and retries.</p>
        <pre className="content-box">{curl}</pre>
        <button className="btn" onClick={() => copy(agentUrl, 'link')}>Copy toll link</button>{' '}
        <button className="btn" onClick={() => copy(curl, 'curl')}>Copy curl snippet</button>
        {copied && <span className="ok"> copied {copied}</span>}
      </section>

      {toll.receipts.length > 0 && (
        <section className="card">
          <h2>Receipts</h2>
          <ul className="receipts">
            {toll.receipts.map((r, i) => (
              <li key={i}>
                {r.amount} {r.currency} · {new Date(r.at).toLocaleString()} ·{' '}
                {r.txHash ? <a href={explorerTx(r.txHash)} target="_blank" rel="noreferrer">{short(r.txHash, 14)}</a> : 'tx hash unavailable'}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function Dashboard({ demo, navigate }) {
  const [tolls, setTolls] = useState([]);
  const refresh = useCallback(() => api('/api/tolls').then((d) => setTolls(d.tolls)).catch(() => {}), []);
  useEffect(() => { refresh(); }, [refresh]);
  const totals = tolls.reduce(
    (a, t) => ({ calls: a.calls + t.calls, attempts: a.attempts + t.attempts, earnings: a.earnings + Number(t.earnings) }),
    { calls: 0, attempts: 0, earnings: 0 },
  );
  return (
    <main>
      <h1>Seller dashboard</h1>
      <div className="stats">
        <div className="stat"><span>{tolls.length}</span>tolls</div>
        <div className="stat"><span>{totals.calls}</span>paid calls</div>
        <div className="stat"><span>{totals.attempts}</span>402 challenges</div>
        <div className="stat"><span>{Number(totals.earnings.toFixed(7))} {demo?.currency || ''}</span>earned (testnet)</div>
      </div>
      {demo && (
        <p className="muted">
          Demo seller <code>{short(demo.seller)}</code> · buyer agent <code>{short(demo.buyer)}</code>
          {demo.buyerBalanceXlm && <> · buyer balance {demo.buyerBalanceXlm} XLM</>}
          {' '}· currency SAC <code>{short(demo.currencySac)}</code>
          {demo.registryContractId
            ? <> · registry contract <code>{short(demo.registryContractId)}</code></>
            : <> · registry contract: pending deployment</>}
        </p>
      )}
      {tolls.map((t) => (
        <section className="card" key={t.id}>
          <h3>{t.title}</h3>
          <p className="muted">
            {t.price} {t.currency}/call · {t.calls} paid · {t.earnings} {t.currency} earned · payee <code>{short(t.payee)}</code>
          </p>
          <div className="row-actions">
            <button className="btn" onClick={() => navigate(`/toll/${t.id}`)}>Open toll page</button>
          </div>
          <RunAgent tollId={t.id} onDone={refresh} />
          {t.receipts.length > 0 && (
            <ul className="receipts">
              {t.receipts.map((r, i) => (
                <li key={i}>
                  {r.amount} {r.currency} · {new Date(r.at).toLocaleString()} ·{' '}
                  {r.txHash ? <a href={explorerTx(r.txHash)} target="_blank" rel="noreferrer">explorer: {short(r.txHash, 14)}</a> : 'tx hash unavailable'}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {!tolls.length && <p className="muted">No tolls yet.</p>}
    </main>
  );
}

export default function App() {
  const [path, navigate] = useRoute();
  const [demo, setDemo] = useState(null);
  useEffect(() => { api('/api/demo').then(setDemo).catch(() => {}); }, []);

  const tollMatch = path.match(/^\/toll\/([a-z0-9]+)$/i);
  return (
    <div className="shell">
      <header>
        <button className="brand" onClick={() => navigate('/')}>⛩ Tollgate</button>
        <nav>
          <button className="btn ghost" onClick={() => navigate('/')}>Home</button>
          <button className="btn ghost" onClick={() => navigate('/dashboard')}>Dashboard</button>
        </nav>
      </header>
      {tollMatch ? (
        <TollPage id={tollMatch[1]} demo={demo} navigate={navigate} />
      ) : path === '/dashboard' ? (
        <Dashboard demo={demo} navigate={navigate} />
      ) : (
        <Home demo={demo} navigate={navigate} />
      )}
      <footer>
        Tollgate · Stellar Hacks: Full Orbit · testnet only — demo funds have no value · MPP charge mode via @stellar/mpp
      </footer>
    </div>
  );
}
