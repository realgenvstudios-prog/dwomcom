'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, XCircle } from 'lucide-react';
import { useAccount } from '@/components/shop/AccountProvider';
import { ShopError, shopFetch } from '@/lib/shop/client';
import { prettyPhone } from '@/lib/shop/phone';

const primary = 'flex-1 px-6 py-3 bg-[#e53935] text-white rounded-lg font-semibold hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-300 text-center';
const secondary = 'flex-1 px-6 py-3 border-2 border-gray-300 text-gray-900 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-60 transition-colors duration-300 text-center';

// Only the owner can ask: they sign in with a code sent to their phone first.
function DeleteRequest() {
  const { user, ready, setUser, signOut } = useAccount();
  // null until we know whether they've already asked.
  const [requested, setRequested] = useState<boolean | null>(null);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const failed = useCallback(
    (e: unknown) => {
      if (e instanceof ShopError && e.status === 401) setUser(null);
      else setError((e as Error).message);
    },
    [setUser],
  );

  const userId = user?.id;
  const check = useCallback(async () => {
    setError('');
    try {
      setRequested((await shopFetch<{ pending: boolean }>('x/account/deletion-requests/me')).pending);
    } catch (e) {
      failed(e);
    }
  }, [failed]);

  useEffect(() => {
    if (userId) void check();
  }, [userId, check]);

  const send = async (path: string, body: object, then: boolean) => {
    setBusy(true);
    setError('');
    try {
      await shopFetch(`x/account/${path}`, { method: 'POST', body });
      setRequested(then);
      setConfirmed(false);
      setReason('');
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  };

  const problem = error ? (
    <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
      <XCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
      <p className="text-red-700 text-sm">{error}</p>
    </div>
  ) : null;

  if (!ready) return <p className="text-gray-600">Loading...</p>;

  if (!user) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Sign in to continue</h2>
          <p className="text-gray-600">We’ll text a code to the phone number on your account, so only you can delete it.</p>
        </div>
        <div className="flex">
          <Link href="/shop/signin?next=/delete-account" className={primary}>
            Sign in
          </Link>
        </div>
        <p className="text-gray-600 text-sm">
          No longer have that number? Email{' '}
          <a href="mailto:support@dwom.app" className="text-[#c62828] font-semibold hover:underline">
            support@dwom.app
          </a>
          .
        </p>
      </div>
    );
  }

  if (requested === null) {
    return error ? (
      <div className="space-y-6">
        {problem}
        <div className="flex">
          <button type="button" onClick={() => void check()} className={secondary}>
            Try again
          </button>
        </div>
      </div>
    ) : (
      <p className="text-gray-600">Loading...</p>
    );
  }

  const account = user.phone ? prettyPhone(user.phone) : user.name || 'your account';

  if (requested) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">We’ve received your request</h2>
          <p className="text-gray-600">
            Your account ({account}) is set to be deleted. Changed your mind? You can keep it, here or in the app, until it’s deleted.
          </p>
        </div>
        {problem}
        <div className="flex">
          <button type="button" disabled={busy} onClick={() => void send('deletion-requests/me/cancel', {}, false)} className={secondary}>
            {busy ? 'Please wait...' : 'Keep my account'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send('request-deletion/self', { reason: reason.trim() || undefined }, true);
      }}
      className="space-y-6"
    >
      <p className="text-gray-700">
        Signed in as <span className="font-semibold">{account}</span>.{' '}
        <button type="button" onClick={() => void signOut()} className="underline">
          Not you?
        </button>
      </p>

      <div>
        <label htmlFor="reason" className="block text-sm font-semibold text-gray-900 mb-2">
          Reason for Deletion (Optional)
        </label>
        <textarea
          id="reason"
          name="reason"
          placeholder="Tell us why, if you’d like to"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#e53935] focus:border-transparent outline-none transition-colors resize-none"
        />
      </div>

      <div className="bg-gray-50 p-4 rounded-lg">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="confirmed"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            required
            className="w-5 h-5 text-[#e53935] rounded focus:ring-2 focus:ring-[#e53935] mt-1 flex-shrink-0"
          />
          <span className="text-sm text-gray-700">
            I understand that this action is permanent and will result in complete removal of my account and data from DWOM
          </span>
        </label>
      </div>

      {problem}

      <div className="flex gap-4 pt-4">
        <Link href="/" className={secondary}>
          Cancel
        </Link>
        <button type="submit" disabled={!confirmed || busy} className={primary}>
          {busy ? 'Please wait...' : 'Delete my account'}
        </button>
      </div>
    </form>
  );
}

export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 py-16">
      <div className="max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white rounded-2xl shadow-xl overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#e53935] to-red-700 px-8 py-12 text-white">
            <h1 className="text-4xl font-bold mb-2">Delete Account & Data</h1>
            <p className="text-red-100">Permanently remove your account and associated information</p>
          </div>

          {/* Content */}
          <div className="p-8 md:p-12">
            {/* Warning Box */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-8 rounded"
            >
              <div className="flex gap-3">
                <AlertCircle className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-yellow-900 mb-1">⚠️ This action is permanent</h3>
                  <p className="text-yellow-800 text-sm">
                    Once your account is deleted, you will not be able to recover your data. Please resolve any pending orders or refunds before deleting.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Info Box */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-8 rounded"
            >
              <h3 className="font-semibold text-blue-900 mb-2">What gets deleted?</h3>
              <ul className="text-blue-800 text-sm space-y-1 ml-5 list-disc">
                <li>Phone number and account credentials</li>
                <li>Order history and delivery preferences</li>
                <li>Subscription information</li>
                <li>Saved payment methods</li>
                <li>Profile preferences and dietary selections</li>
              </ul>
            </motion.div>

            <DeleteRequest />

            {/* FAQ */}
            <div className="mt-12 pt-8 border-t border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>
              
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">How long will it take to delete my account?</h3>
                  <p className="text-gray-600 text-sm">Once we’ve processed your request, your account is deleted after 30 days.</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Can I cancel my deletion request?</h3>
                  <p className="text-gray-600 text-sm">Yes. Sign in here or open the app and choose to keep your account, any time before it’s deleted. After that it can’t be undone.</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">What about my pending orders?</h3>
                  <p className="text-gray-600 text-sm">If you have active orders, please cancel them first or wait for delivery completion before requesting account deletion. We cannot process deletion requests for accounts with incomplete transactions.</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Will my contacts be notified?</h3>
                  <p className="text-gray-600 text-sm">No. Your account deletion is confidential. We will not notify any contacts or linked accounts about your deletion unless required by law.</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">What data is retained after deletion?</h3>
                  <p className="text-gray-600 text-sm">For legal and financial compliance, we may retain aggregated transaction data (without personal identifiers) and transaction records as required by law for 7 years. Your personal information will be permanently deleted.</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Can I delete my account through the app?</h3>
                  <p className="text-gray-600 text-sm">Yes. You can ask in the DWOM app or on this page.</p>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-900 mb-2">Need help? Contact us</h3>
                  <p className="text-gray-600 text-sm">If you have additional questions or need assistance, reach out to our support team at <a href="mailto:support@dwom.app" className="text-[#e53935] font-semibold hover:underline">support@dwom.app</a></p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
