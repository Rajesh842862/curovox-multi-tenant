import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import App from "../App";
import LoginPage from "../pages/LoginPage";
import AdminLayout from "../components/AdminLayout";
import { useSession } from "../context/SessionContext";

const DashBoard = lazy(() => import("../components/DashBoard"));
const Form = lazy(() => import("../components/Form"));
const NotFound = lazy(() => import("../components/NotFound"));
const Reports = lazy(() => import("../components/Reports"));
const AdminDashboard = lazy(() => import("../pages/AdminDashboard"));
const ClientsPage = lazy(() => import("../pages/ClientsPage"));
const UsersPage = lazy(() => import("../pages/UsersPage"));
const UnknownEventsPage = lazy(() => import("../pages/UnknownEventsPage"));
const ReportsOverviewPage = lazy(() => import("../pages/ReportsOverviewPage"));

const RootLayout = () => {
	const { identity, authLoading, sessionEnded, clearSession } = useSession();
	const navigate = useNavigate();
	const location = useLocation();

	if (authLoading) {
		return <div className="route-loading" aria-label="Loading session">Loading secure session…</div>;
	}

	// A revoked or expired session takes precedence over every route,
	// including Audio Locked and Code Blue monitoring visuals.
	if (sessionEnded) {
		const loginPath = identity?.role === "super_admin" || location.pathname === "/super-admin"
			? "/super-admin"
			: "/login";
		return (
			<div className="app-root h-screen">
				<div className="disconnected-screen" role="alert">
					<div className="disconnected-icon">{"\u26A0\uFE0F"}</div>
					<div className="disconnected-title">SESSION ENDED</div>
					<div className="disconnected-sub">
						YOUR MONITORING SESSION HAS ENDED
						<br />
						PLEASE SIGN IN AGAIN
					</div>
					<button
						className="enable-btn"
						onClick={() => {
							clearSession();
							navigate(loginPath, { replace: true });
						}}
					>
						SIGN IN AGAIN
					</button>
				</div>
			</div>
		);
	}

	return (
		<Suspense fallback={<div className="route-loading" aria-label="Loading page">Loading page…</div>}>
			<Routes>
				<Route element={identity ? <Navigate to={identity.role === "super_admin" ? "/admin" : "/"} replace /> : <LoginPage mode="client" />} path="/login" />
				<Route element={identity ? <Navigate to={identity.role === "super_admin" ? "/admin" : "/"} replace /> : <LoginPage mode="super_admin" />} path="/super-admin" />
				{/* Super Admin Live Monitor keeps the management shell so the NavBar,
				    sidebar and client selector stay available during alerts. */}
				<Route
					element={identity
						? identity.role === "super_admin"
							? <AdminLayout><App embedded /></AdminLayout>
							: <App />
						: <Navigate to="/login" replace />}
					path="/"
				/>
				<Route element={identity ? <Form /> : <Navigate to="/login" replace />} path="/form" />
				<Route element={identity ? <Reports /> : <Navigate to="/login" replace />} path="/reports" />
				<Route element={identity ? <DashBoard /> : <Navigate to="/login" replace />} path="/dashboard" />
				<Route element={identity?.role === "super_admin" ? <AdminLayout /> : <Navigate to="/login" replace />}>
					<Route element={<AdminDashboard />} path="/admin" />
					<Route element={<ClientsPage />} path="/admin/clients" />
					<Route element={<UsersPage />} path="/admin/users" />
					<Route element={<UnknownEventsPage />} path="/admin/unknown-events" />
					<Route element={<ReportsOverviewPage />} path="/admin/reports" />
					<Route element={<Form embedded />} path="/admin/reports/form" />
					<Route element={<Reports embedded />} path="/admin/reports/generated" />
				</Route>
				<Route path="*" element={<NotFound />} />
			</Routes>
		</Suspense>
	);
};

export default RootLayout;
