import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import DeleteAccountPage from '@/components/DeleteAccountPage';
import { AccountProvider } from '@/components/shop/AccountProvider';

export default function DeleteAccount() {
  return (
    <main>
      <Navbar />
      <AccountProvider>
        <DeleteAccountPage />
      </AccountProvider>
      <Footer />
    </main>
  );
}
