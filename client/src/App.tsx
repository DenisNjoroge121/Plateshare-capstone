import { useEffect, useState, type FormEvent } from 'react';
import { Leaf, PackagePlus, ShoppingBag, LogOut, Clock, CheckCircle2 } from 'lucide-react';
import { api, type User, type FoodBatch, type Reservation, type ImpactSummary } from './api';

function formatCountdown(isoDate: string): string {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('plateshare_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [tab, setTab] = useState<'market' | 'mine' | 'vendor'>('market');

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'CLAIMANT' | 'VENDOR'>('CLAIMANT');

  // Data state
  const [batches, setBatches] = useState<FoodBatch[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [impact, setImpact] = useState<ImpactSummary>({
    totalKgRescued: 0,
    co2SavedKg: 0,
    rescuedCount: 0,
  });
  const [claimQty, setClaimQty] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Vendor batch form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [weightKgPerUnit, setWeightKgPerUnit] = useState(0.5);
  const [expiresInHours, setExpiresInHours] = useState(3);

  const notify = (msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setMessage(null);
    } else {
      setMessage(msg);
      setError(null);
    }
  };

  const loadPublicData = async () => {
    const [batchesRes, impactRes] = await Promise.all([
      api.get<FoodBatch[]>('/batches'),
      api.get<ImpactSummary>('/reservations/impact'),
    ]);
    setBatches(batchesRes.data);
    setImpact(impactRes.data);
  };

  const loadMyReservations = async () => {
    if (!localStorage.getItem('plateshare_token')) return;
    const res = await api.get<Reservation[]>('/reservations/mine');
    setReservations(res.data);
  };

  useEffect(() => {
    loadPublicData().catch(() => notify('Could not reach API. Check VITE_API_URL.', true));
    if (user) {
      loadMyReservations().catch(() => {});
    }
  }, [user]);

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        authMode === 'login'
          ? { email, password }
          : { email, password, name, role };
      const res = await api.post(endpoint, payload);
      localStorage.setItem('plateshare_token', res.data.accessToken);
      localStorage.setItem('plateshare_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      setEmail('');
      setPassword('');
      setName('');
      notify(`Signed in as ${res.data.user.name} (${res.data.user.role})`);
    } catch (err: any) {
      notify(err?.response?.data?.message || 'Authentication failed', true);
    }
  };

  const demoLogin = async (demoEmail: string) => {
    try {
      const res = await api.post('/auth/login', {
        email: demoEmail,
        password: 'Password123!',
      });
      localStorage.setItem('plateshare_token', res.data.accessToken);
      localStorage.setItem('plateshare_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      notify(`Logged in as ${res.data.user.name}`);
    } catch (err: any) {
      notify(err?.response?.data?.message || 'Demo login failed', true);
    }
  };

  const logout = () => {
    localStorage.removeItem('plateshare_token');
    localStorage.removeItem('plateshare_user');
    setUser(null);
    setReservations([]);
    setTab('market');
  };

  const handleClaim = async (batchId: string) => {
    if (!user) {
      notify('Please log in first to reserve food portions.', true);
      return;
    }
    const qty = claimQty[batchId] || 1;
    try {
      await api.post('/reservations', { batchId, quantity: qty });
      notify(`Reserved ${qty} portion(s) — 30-minute pickup hold active.`);
      await Promise.all([loadPublicData(), loadMyReservations()]);
    } catch (err: any) {
      notify(err?.response?.data?.message || 'Could not reserve batch', true);
    }
  };

  const handleCreateBatch = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000).toISOString();
      await api.post('/batches', {
        title,
        description,
        quantity: Number(quantity),
        weightKgPerUnit: Number(weightKgPerUnit),
        expiresAt,
      });
      setTitle('');
      setDescription('');
      notify('New surplus batch published to marketplace.');
      setTab('market');
      await loadPublicData();
    } catch (err: any) {
      notify(err?.response?.data?.message || 'Failed to publish batch', true);
    }
  };

  const handlePickup = async (id: string) => {
    try {
      await api.patch(`/reservations/${id}/pickup`);
      notify('Marked reservation as picked up.');
      await Promise.all([loadMyReservations(), loadPublicData()]);
    } catch (err: any) {
      notify(err?.response?.data?.message || 'Could not update pickup status', true);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Top Navbar */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-2">
            <Leaf className="h-6 w-6 text-emerald-600" />
            <span className="text-xl font-bold tracking-tight">PlateShare</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              SDG 12 &amp; SDG 2
            </span>
          </div>

          <nav className="flex items-center gap-2">
            <button
              onClick={() => setTab('market')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tab === 'market' ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              Marketplace
            </button>
            {user && (
              <button
                onClick={() => setTab('mine')}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  tab === 'mine' ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'
                }`}
              >
                My Pickups ({reservations.length})
              </button>
            )}
            {user?.role === 'VENDOR' && (
              <button
                onClick={() => setTab('vendor')}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  tab === 'vendor' ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'
                }`}
              >
                <PackagePlus className="h-4 w-4" /> Post Batch
              </button>
            )}
            {user && (
              <button
                onClick={logout}
                className="ml-2 flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {/* Impact Banner */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-stone-500">Surplus Food Rescued</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{impact.totalKgRescued} kg</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-stone-500">Estimated CO₂ Prevented</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{impact.co2SavedKg} kg CO₂e</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-stone-500">Active &amp; Completed Claims</p>
            <p className="mt-1 text-2xl font-bold text-stone-900">{impact.rescuedCount}</p>
          </div>
        </section>

        {/* Feedback Alerts */}
        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Auth Card when Logged Out */}
        {!user && (
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">
                  {authMode === 'login' ? 'Sign In to PlateShare' : 'Create an Account'}
                </h2>
                <p className="text-sm text-stone-500">
                  Use demo accounts for instant testing or register as a Vendor or Claimant.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => demoLogin('bakery@plateshare.app')}
                  className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                >
                  Demo Vendor Login
                </button>
                <button
                  type="button"
                  onClick={() => demoLogin('shelter@plateshare.app')}
                  className="rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200"
                >
                  Demo Claimant Login
                </button>
              </div>
            </div>

            <form onSubmit={handleAuth} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              {authMode === 'register' && (
                <input
                  type="text"
                  placeholder="Organization / Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              )}
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              {authMode === 'register' && (
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'CLAIMANT' | 'VENDOR')}
                  className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="CLAIMANT">Community Claimant</option>
                  <option value="VENDOR">Food Vendor</option>
                </select>
              )}
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {authMode === 'login' ? 'Sign In' : 'Register'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="mt-3 text-xs font-medium text-emerald-700 underline"
            >
              {authMode === 'login'
                ? 'Need an account? Register here'
                : 'Already have an account? Sign in'}
            </button>
          </section>
        )}

        {/* Tab 1: Marketplace */}
        {tab === 'market' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <ShoppingBag className="h-5 w-5 text-emerald-600" /> Available Surplus Batches
              </h2>
              <button
                onClick={() => loadPublicData()}
                className="text-xs font-medium text-stone-600 underline"
              >
                Refresh list
              </button>
            </div>

            {batches.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
                No active surplus batches right now. Vendors can post new batches from their portal.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {batches.map((batch) => {
                  const selectedQty = claimQty[batch.id] || 1;
                  return (
                    <div
                      key={batch.id}
                      className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-emerald-700">
                            {batch.vendor.name}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> {formatCountdown(batch.expiresAt)}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-stone-900">{batch.title}</h3>
                        <p className="mt-1 text-sm text-stone-600">{batch.description}</p>
                      </div>

                      <div className="mt-4 border-t border-stone-100 pt-4">
                        <div className="mb-3 flex items-center justify-between text-xs text-stone-600">
                          <span>
                            <strong>{batch.quantityAvailable}</strong> of {batch.quantityTotal} left
                          </span>
                          <span>~{batch.weightKgPerUnit} kg / portion</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={batch.quantityAvailable}
                            value={selectedQty}
                            onChange={(e) =>
                              setClaimQty((prev) => ({
                                ...prev,
                                [batch.id]: Math.max(1, Number(e.target.value)),
                              }))
                            }
                            className="w-20 rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
                          />
                          <button
                            onClick={() => handleClaim(batch.id)}
                            className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
                          >
                            Reserve Portion
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: My Pickups */}
        {tab === 'mine' && user && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">My Reservations</h2>
            {reservations.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-500">
                You have no reservations yet. Claim a batch in the Marketplace tab.
              </div>
            ) : (
              <div className="space-y-3">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4"
                  >
                    <div>
                      <p className="font-semibold">{res.batch.title}</p>
                      <p className="text-xs text-stone-500">
                        Qty: {res.quantity} • Status: <strong>{res.status}</strong> • Hold until:{' '}
                        {new Date(res.holdUntil).toLocaleTimeString()}
                      </p>
                    </div>
                    {res.status === 'RESERVED' && (
                      <button
                        onClick={() => handlePickup(res.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Mark Picked Up
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Vendor Post Batch */}
        {tab === 'vendor' && user?.role === 'VENDOR' && (
          <section className="rounded-xl border border-stone-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold">Publish Surplus Food Batch</h2>
            <form onSubmit={handleCreateBatch} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Batch title (e.g., Evening Croissant Box)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Short description & pickup notes"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <div>
                <label className="block text-xs font-medium text-stone-600">Portions Available</label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  required
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600">Weight per Portion (kg)</label>
                <input
                  type="number"
                  step="0.05"
                  min={0.05}
                  value={weightKgPerUnit}
                  onChange={(e) => setWeightKgPerUnit(Number(e.target.value))}
                  required
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600">Expires In (hours)</label>
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  required
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Publish Batch
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}