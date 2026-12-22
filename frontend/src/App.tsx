import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ScrollButtons from "./components/common/ScrollButtons";
import ScrollManager from "./components/common/ScrollManager";
import SnakeLoader from "./components/common/SnakeLoader";
import TermsGate from "./components/legal/TermsGate";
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
import { NotificationsPage, SecurityPage as PortalSecurityPage, SettingsPage, SupportPage } from "./pages/profile/AccountPages";
import { ContactPage } from "./pages/public/InfoPages";
import HomePage from "./pages/public/HomePage";
import { AboutPage, BusinessPage, PersonalPage, SecurityPage, ServicesPage } from "./pages/public/MarketingPages";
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
  const favicon = useAssets((state) => state.assets.favicon?.url);

  useEffect(() => {
    void hydrate();
    void loadAssets();
  }, [hydrate, loadAssets]);

  useEffect(() => {
    if (!favicon) return;
    const links = document.querySelectorAll<HTMLLinkElement>("link[rel='icon'], link[rel='shortcut icon'], link[rel='apple-touch-icon']");
    links.forEach((link) => {
      link.href = favicon;
    });
  }, [favicon]);

  if (!ready) return <SnakeLoader size="full" label="Loading Bellmont Trust Bank" />;

  return (
    <BrowserRouter>
      <ScrollManager />
      <TermsGate />
      <ScrollButtons />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/personal" element={<PersonalPage />} />
          <Route path="/business" element={<BusinessPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/security" element={<SecurityPage />} />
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
            <Route path="security" element={<PortalSecurityPage />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
