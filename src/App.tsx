import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { MainLayout } from './layouts/MainLayout';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ContactPage } from './pages/ContactPage';
import { DonationHistoryPage } from './pages/DonationHistoryPage';
import { DonorDetailsPage } from './pages/DonorDetailsPage';
import { FindDonorsPage } from './pages/FindDonorsPage';
import { HomePage } from './pages/HomePage';
import { IncomingRequestsPage } from './pages/IncomingRequestsPage';
import { LoginPage } from './pages/LoginPage';
import { MyDashboardPage } from './pages/MyDashboardPage';
import { MyProfilePage } from './pages/MyProfilePage';
import { MySentRequestsPage } from './pages/MySentRequestsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { RegisterDonorPage } from './pages/RegisterDonorPage';
import { RegisterUserPage } from './pages/RegisterUserPage';
import { SendRequestPage } from './pages/SendRequestPage';

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
          <MainLayout>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/register" element={<RegisterUserPage />} />
              <Route path="/donor-register" element={<RegisterDonorPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/find-donors" element={<FindDonorsPage />} />
              <Route path="/donors/:id" element={<DonorDetailsPage />} />
              <Route path="/requests/new/:donorId" element={<SendRequestPage />} />
              <Route path="/send-request" element={<SendRequestPage />} />

              {/* Authenticated User / Donor Routes */}
              <Route
                path="/my-dashboard"
                element={
                  <ProtectedRoute requiredRoles={['user', 'donor', 'admin']}>
                    <MyDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requiredRoles={['user', 'donor', 'admin']}>
                    <MyDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/incoming-requests"
                element={
                  <ProtectedRoute requiredRoles={['donor', 'admin']}>
                    <IncomingRequestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-requests"
                element={
                  <ProtectedRoute requiredRoles={['user', 'donor', 'admin']}>
                    <MySentRequestsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/history" element={<DonationHistoryPage />} />
              <Route path="/donation-history" element={<DonationHistoryPage />} />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute requiredRoles={['user', 'donor', 'admin']}>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute requiredRoles={['user', 'donor', 'admin']}>
                    <MyProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Console */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </MainLayout>
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}
