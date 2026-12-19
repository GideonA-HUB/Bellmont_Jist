import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import SnakeLoader from "./components/common/SnakeLoader";
import AppLayout from "./layouts/AppLayout";
import PublicLayout from "./layouts/PublicLayout";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "./pages/auth/AuthPages";
import DashboardPage from "./pages/dashboard/DashboardPage";
import { CardsPage, DepositsPage, LoansPage } from "./pages/deposits/ServicePages";
import { NotificationsPage, SecurityPage, SettingsPage, SupportPage } from "./pages/profile/AccountPages";
import { ContactPage, InfoPage } from "./pages/public/InfoPages";
import HomePage from "./pages/public/HomePage";
import {
  InternationalTransferPage,
  LocalTransferPage,
  TransactionDetailPage,
  TransactionsPage,
  TransferHistoryPage,
} from "./pages/transactions/MoneyPages";
import ProtectedRoute from "./routes/ProtectedRoute";
import { useAuth } from "./stores/auth";
import { useAssets } from "./stores/assets";

export default function App() {
  const hydrate = useAuth((state) => state.hydrate);
  const ready = useAuth((state) => state.ready);
  const loadAssets = useAssets((state) => state.load);

  useEffect(() => {
    void hydrate();
    void loadAssets();
  }, [hydrate, loadAssets]);

  if (!ready) return <SnakeLoader size="full" label="Loading Bellmont Trust Bank" />;

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<InfoPage title="About Us" description="Bellmont Trust Bank is building a calmer, clearer digital banking experience." body={["We design for trust: readable information, careful confirmations, and support that stays with you.", "This website introduces the bank. Live deposit-taking and payment services require licensed integrations that are not represented as active in this sandbox."]} />} />
          <Route path="/personal" element={<InfoPage title="Personal Banking" description="Everyday accounts for individuals." body={["Open a personal checking account, track activity, request deposits, and send transfers after verification.", "Your dashboard shows local time, available balance, and recent activity from the ledger."]} />} />
          <Route path="/business" element={<InfoPage title="Business Banking" description="Commercial services are being prepared." body={["Business accounts, payroll, and multi-user access are planned extensions.", "Contact support if you would like to register interest. No business account is opened automatically in this release."]} />} />
          <Route path="/services" element={<InfoPage title="Services" description="Digital services available in the customer portal." body={["Local transfers, international wire requests, deposits, card applications, loans, notifications, and support tickets.", "External payment providers are used only when configured. Until then, the platform remains a sandbox."]} />} />
          <Route path="/security" element={<InfoPage title="Security" description="How Bellmont protects customer access and money movement." body={["Passwords are hashed, sessions expire, login attempts are throttled, and sensitive administrative actions are audited.", "Customers can hide balances, set a transaction PIN, and enable an authenticator app."]} />} />
          <Route path="/contact" element={<ContactPage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="transactions/:id" element={<TransactionDetailPage />} />
            <Route path="cards" element={<CardsPage />} />
            <Route path="transfers/local" element={<LocalTransferPage />} />
            <Route path="transfers/international" element={<InternationalTransferPage />} />
            <Route path="transfers/history" element={<TransferHistoryPage />} />
            <Route path="deposits" element={<DepositsPage />} />
            <Route path="loans" element={<LoansPage />} />
            <Route path="loans/history" element={<LoansPage history />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
