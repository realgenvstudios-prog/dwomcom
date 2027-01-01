'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, ChevronDown, Loader2, LocateFixed, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { MAX_ADDRESSES, useAddresses, type DeliveryCheck, type ShopAddress } from './AddressProvider';
import { ShopError, shopFetch } from '@/lib/shop/client';
import { money } from '@/lib/shop/format';

interface Suggestion {
  placeId: string;
  title: string;
  subtitle: string;
}

interface Picked {
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  check: DeliveryCheck | null;
}

type View = 'list' | 'search' | 'details';
const LABELS = ['Home', 'Work', 'Other'];

function DeliveryBadge({ check }: { check?: DeliveryCheck | null }) {
  if (!check) return null;
  return check.deliverable ? (
    <span className="text-[13px] text-[#2f7a3e]">
      We deliver here{check.zone?.name ? `, ${check.zone.name}` : ''}
      {typeof check.deliveryFee === 'number' ? ` · ${money(check.deliveryFee)} delivery` : ''}
    </span>
  ) : (
    <span className="text-[13px] text-brand-deep">We don&rsquo;t deliver here yet</span>
  );
}

export default function DeliverTo() {
  const { user, ready } = useAccount();
  const { addresses, current, checks, choose, add, remove } = useAddresses();
  const path = usePathname() ?? '/shop';
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>('list');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [details, setDetails] = useState('');
  const [label, setLabel] = useState('Home');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The address they're about to remove, asked about in its own row.
  const [removing, setRemoving] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // One Google search session per address added, so a search and the place picked are billed once.
  const sessionRef = useRef('');
  const newSession = () => {
    sessionRef.current = Math.random().toString(36).slice(2) + Date.now().toString(36);
  };

  const open = () => {
    newSession();
    setView(user && addresses.length === 0 ? 'search' : 'list');
    setError(null);
    setRemoving(null);
    setNote(null);
    dialog.current?.showModal();
    // Start on the sheet itself, not its close button (which would show a focus ring after a tap).
    dialog.current?.focus();
  };
  const close = () => dialog.current?.close();

  // Other parts of the shop (checkout) can open this panel.
  useEffect(() => {
    const onOpen = () => open();
    window.addEventListener('dwom:choose-address', onOpen);
    return () => window.removeEventListener('dwom:choose-address', onOpen);
  });

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => e.target === d && d.close();
    d.addEventListener('click', onClick);
    return () => d.removeEventListener('click', onClick);
  }, []);

  // Search as they type, a moment after they stop.
  useEffect(() => {
    if (view !== 'search') return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const r = await shopFetch<Suggestion[]>(`x/geo/autocomplete?input=${encodeURIComponent(q)}&session=${sessionRef.current}`);
        setResults(Array.isArray(r) ? r : []);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, view]);

  const at = async (lat: number, lng: number, title: string, subtitle: string) => {
    const check = await shopFetch<DeliveryCheck>(`x/delivery/check?lat=${lat}&lng=${lng}`).catch(() => null);
    setPicked({ title, subtitle, lat, lng, check });
    setDetails('');
    setView('details');
  };

  const pick = async (s: Suggestion) => {
    setBusy(true);
    setError(null);
    try {
      const r = await shopFetch<{ location: { lat: number; lng: number } | null }>(`x/geo/place?placeId=${encodeURIComponent(s.placeId)}&session=${sessionRef.current}`);
      if (!r.location) throw new Error('We couldn’t find that place on the map. Try another search.');
      await at(r.location.lat, r.location.lng, s.title, s.subtitle);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const here = () => {
    if (!navigator.geolocation) return setError('Your browser can’t share your location. Search for the address instead.');
    setBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const r = await shopFetch<{ addressText?: string; plusCode?: string | null }>(`x/geo/reverse?lat=${coords.latitude}&lng=${coords.longitude}`).catch(() => null);
          const text = r?.addressText || 'Your current location';
          const [title, ...rest] = text.split(',');
          await at(coords.latitude, coords.longitude, title.trim(), rest.join(',').trim());
        } finally {
          setBusy(false);
        }
      },
      () => {
        setBusy(false);
        setError('We couldn’t get your location. Allow location for this site, or search for the address.');
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) return;
    if (details.trim().length < 3) return setError('Add a house number, street or landmark so the rider can find you.');
    setBusy(true);
    setError(null);
    try {
      const place = [picked.title, picked.subtitle].filter(Boolean).join(', ');
      await add({ label, addressText: `${details.trim()}, ${place}`.slice(0, 250), placeName: picked.title, lat: picked.lat, lng: picked.lng });
      close();
      setQuery('');
      setResults([]);
      newSession();
    } catch (err) {
      setError(err instanceof ShopError ? err.message : 'We couldn’t save that address. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (a: ShopAddress) => (a.label && a.label !== 'Other' ? a.label : a.placeName || a.addressText.split(',')[0]);
  // Where we deliver once this one is gone, when it's the one in use.
  const nextAfter = (a: ShopAddress) => (a.id === current?.id ? addresses.find((x) => x.id !== a.id) : undefined);

  const removeNow = async (a: ShopAddress) => {
    const next = nextAfter(a);
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const { movedPlans } = await remove(a.id, next?.id);
      setRemoving(null);
      if (movedPlans && (next ?? current)) setNote(`Your plan will now be delivered to ${nameOf((next ?? current)!)}.`);
      if (addresses.length === 1) setView('search');
    } catch (err) {
      setError(err instanceof ShopError ? err.message : 'We couldn’t remove that address. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const shown = current ? current.label || current.placeName || 'Your address' : 'Accra';

  return (
    <>
      <button type="button" onClick={open} aria-haspopup="dialog" className="flex min-h-11 min-w-0 items-center gap-1 rounded-full pr-2 text-left md:pl-2">
        <MapPin size={18} className="shrink-0 text-brand-deep" />
        <span className="min-w-0">
          <span className="hidden text-[12px] leading-tight text-subtle md:block">Deliver to</span>
          <span className="block max-w-[34vw] truncate text-[14px] font-medium leading-tight text-ink md:max-w-[200px] md:text-[15px]">{shown}</span>
        </span>
        <ChevronDown size={15} className="shrink-0 text-subtle" />
      </button>

      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-labelledby="deliver-title"
        className="outline-none m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[28px] bg-white p-0 text-ink shadow-[0_-10px_40px_rgba(0,0,0,.18)] backdrop:bg-black/40 open:animate-[rise_.22s_ease-out] md:m-auto md:max-w-[480px] md:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pb-1 pt-4">
          <h2 id="deliver-title" className="text-[20px] font-semibold tracking-[-0.02em]">
            {view === 'details' ? 'Add details' : view === 'search' ? 'Add an address' : 'Where should we deliver?'}
          </h2>
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 grid h-11 w-11 place-items-center rounded-full hover:bg-black/5">
            <X size={20} />
          </button>
        </div>

        <div className="max-h-[calc(92dvh-72px)] overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {!ready ? (
            <p className="py-8 text-center text-subtle">
              <Loader2 className="mx-auto animate-spin" />
            </p>
          ) : !user ? (
            <div className="py-4">
              <p className="text-[16px] text-subtle">Sign in to save your address and see if we deliver there. The same addresses work in the DWOM app.</p>
              <Link href={`/shop/signin?next=${encodeURIComponent(path)}`} onClick={close} className="mt-5 flex h-12 items-center justify-center rounded-full bg-ink text-[16px] font-semibold text-white">
                Sign in
              </Link>
            </div>
          ) : view === 'list' ? (
            <div className="pt-2">
              <ul className="divide-y divide-hairline/70">
                {addresses.map((a) => {
                  const on = current?.id === a.id;
                  return (
                    <li key={a.id}>
                     <div className="flex items-start gap-1">
                      <button type="button" onClick={() => void choose(a.id)} aria-pressed={on} className="flex min-w-0 flex-1 items-start gap-3 py-3.5 text-left">
                        <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-ink bg-ink text-white' : 'border-[#c9c7c1]'}`}>
                          {on ? <Check size={14} strokeWidth={3} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-medium">{a.label || 'Address'}</span>
                          <span className="block text-[14px] leading-snug text-subtle">{a.addressText}</span>
                          {on ? <DeliveryBadge check={checks[a.id]} /> : null}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setNote(null);
                          setRemoving(removing === a.id ? null : a.id);
                        }}
                        disabled={busy}
                        aria-expanded={removing === a.id}
                        aria-label={`Remove ${nameOf(a)}`}
                        className="-mr-2 mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-subtle hover:bg-black/5 hover:text-ink"
                      >
                        <Trash2 size={18} />
                      </button>
                     </div>
                      {removing === a.id ? (
                        <div className="mb-3.5 rounded-2xl bg-[#f7f6f3] p-4">
                          <p className="text-[15px] font-medium">Remove {nameOf(a)}?</p>
                          {nextAfter(a) ? <p className="mt-0.5 text-[14px] text-subtle">We&rsquo;ll deliver to {nameOf(nextAfter(a)!)} instead.</p> : null}
                          {error ? (
                            <p role="alert" className="mt-1 text-[14px] text-brand-deep">
                              {error}
                            </p>
                          ) : null}
                          <div className="mt-3 flex gap-2">
                            <button type="button" onClick={() => setRemoving(null)} disabled={busy} className="h-11 flex-1 rounded-full bg-white text-[15px] font-medium">
                              Keep it
                            </button>
                            <button type="button" onClick={() => void removeNow(a)} disabled={busy} className="flex h-11 flex-1 items-center justify-center rounded-full bg-brand-deep text-[15px] font-semibold text-white">
                              {busy ? <Loader2 size={18} className="animate-spin" /> : 'Remove'}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {note ? (
                <p role="status" className="mt-2 text-[14px] text-subtle">
                  {note}
                </p>
              ) : null}
              {addresses.length < MAX_ADDRESSES ? (
                <button type="button" onClick={() => setView('search')} className="mt-2 flex h-12 w-full items-center gap-2 rounded-full px-1 text-[16px] font-medium text-ink">
                  <Plus size={20} /> Add a new address
                </button>
              ) : (
                <p className="mt-3 text-[14px] text-subtle">You can save up to {MAX_ADDRESSES} addresses. Remove one to add another.</p>
              )}
              {current ? (
                <button type="button" onClick={close} className="mt-3 h-12 w-full rounded-full bg-ink text-[16px] font-semibold text-white">
                  Deliver here
                </button>
              ) : null}
            </div>
          ) : view === 'search' ? (
            <div className="pt-2">
              <label className="flex h-12 items-center gap-2.5 rounded-full bg-[#f3f2ef] px-4 ring-ink/80 focus-within:bg-white focus-within:ring-2">
                <Search size={18} className="shrink-0 text-subtle" />
                <input
                  autoFocus
                  type="search"
                  aria-label="Search for an area, street or place"
                  placeholder="Area, street or landmark"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setError(null);
                  }}
                  className="w-full bg-transparent text-[16px] focus:outline-none"
                />
                {searching || busy ? <Loader2 size={18} className="shrink-0 animate-spin text-subtle" /> : null}
              </label>
              <button type="button" onClick={here} disabled={busy} className="mt-2 flex h-12 w-full items-center gap-2.5 rounded-full px-2 text-left text-[16px] font-medium text-ink">
                <LocateFixed size={19} className="text-brand-deep" /> Use my current location
              </button>
              {error ? (
                <p role="alert" className="mt-1 text-[14px] text-brand-deep">
                  {error}
                </p>
              ) : null}
              <ul className="mt-1 divide-y divide-hairline/70">
                {results.map((r) => (
                  <li key={r.placeId}>
                    <button type="button" disabled={busy} onClick={() => void pick(r)} className="flex w-full items-start gap-3 py-3 text-left">
                      <MapPin size={18} className="mt-0.5 shrink-0 text-subtle" />
                      <span className="min-w-0">
                        <span className="block text-[16px]">{r.title}</span>
                        {r.subtitle ? <span className="block text-[14px] text-subtle">{r.subtitle}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {query.trim().length >= 2 && !searching && results.length === 0 && !error ? (
                <p className="py-4 text-[15px] text-subtle">No places found. Try a nearby landmark or the area&rsquo;s name.</p>
              ) : null}
              {addresses.length > 0 ? (
                <button type="button" onClick={() => setView('list')} className="mt-3 h-11 text-[15px] font-medium text-ink underline underline-offset-2">
                  Back to my addresses
                </button>
              ) : null}
            </div>
          ) : picked ? (
            <form onSubmit={save} noValidate className="pt-2">
              <div className="rounded-2xl bg-[#f7f6f3] p-4">
                <p className="text-[16px] font-medium">{picked.title}</p>
                {picked.subtitle ? <p className="text-[14px] text-subtle">{picked.subtitle}</p> : null}
                <div className="mt-1.5">
                  <DeliveryBadge check={picked.check} />
                </div>
              </div>
              {picked.check && !picked.check.deliverable ? (
                <p className="mt-3 text-[14px] text-subtle">You can still save it, but orders to this address can&rsquo;t be placed until we deliver there.</p>
              ) : null}
              <label htmlFor="addr-details" className="mt-5 block text-[14px] font-medium">
                House number, street or landmark
              </label>
              <input
                id="addr-details"
                autoFocus
                autoComplete="address-line1"
                placeholder="House 12, opposite the blue gate"
                value={details}
                onChange={(e) => {
                  setDetails(e.target.value);
                  setError(null);
                }}
                className="mt-2 h-12 w-full rounded-2xl border border-hairline px-4 text-[16px] focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
              />
              <fieldset className="mt-5">
                <legend className="text-[14px] font-medium">Save as</legend>
                <div className="mt-2 flex gap-2">
                  {LABELS.map((l) => (
                    <button key={l} type="button" aria-pressed={label === l} onClick={() => setLabel(l)} className={`h-10 rounded-full px-4 text-[15px] transition ${label === l ? 'bg-ink text-white' : 'bg-[#f3f2ef] text-ink'}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </fieldset>
              {error ? (
                <p role="alert" className="mt-3 text-[14px] text-brand-deep">
                  {error}
                </p>
              ) : null}
              <div className="mt-6 flex gap-3">
                <button type="button" onClick={() => setView('search')} className="h-12 rounded-full px-4 text-[15px] font-medium">
                  Change
                </button>
                <button type="submit" disabled={busy} className="flex h-12 flex-1 items-center justify-center rounded-full bg-ink text-[16px] font-semibold text-white disabled:bg-[#d9d7d2]">
                  {busy ? <Loader2 size={20} className="animate-spin" /> : 'Save address'}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
