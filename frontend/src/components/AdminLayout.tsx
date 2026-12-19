import {
	AppstoreOutlined,
	BarChartOutlined,
	ClusterOutlined,
	FileSearchOutlined,
	MonitorOutlined,
	TeamOutlined,
	UserOutlined,
} from "@ant-design/icons";
import { Drawer, Layout, Menu } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import logo from "../assets/logo/CurovoxPlusLogo.png";
import darkLogo from "../assets/logo/DarkModeCurovoxPlusLogo.png";
import useTheme from "../context/Theme/useTheme";
import NavBar from "./NavBar";

const { Sider, Content } = Layout;
const COMPACT_NAVIGATION = "(max-width: 1439px)";

const menuItems = [
	{ key: "/admin", icon: <AppstoreOutlined />, label: "Dashboard" },
	{ key: "/admin/clients", icon: <ClusterOutlined />, label: "Clients" },
	{ key: "/admin/users", icon: <TeamOutlined />, label: "Users" },
	{ key: "/", icon: <MonitorOutlined />, label: "Live Monitor" },
	{ key: "/admin/unknown-events", icon: <FileSearchOutlined />, label: "Unknown Events" },
	{ key: "/admin/reports", icon: <BarChartOutlined />, label: "Reports" },
];

export default function AdminLayout({ children }: { children?: ReactNode }) {
	const navigate = useNavigate();
	const location = useLocation();
	const { theme } = useTheme();
	const [compactViewport, setCompactViewport] = useState(
		() => window.matchMedia(COMPACT_NAVIGATION).matches
	);
	const [manualCollapse, setManualCollapse] = useState<boolean | null>(null);
	const [mobileOpen, setMobileOpen] = useState(false);
	const collapsed = manualCollapse ?? compactViewport;

	useEffect(() => {
		const query = window.matchMedia(COMPACT_NAVIGATION);
		const update = () => {
			setCompactViewport(query.matches);
			// Preserve manual choice within a layout range, but use its safe
			// default when the available navigation space changes materially.
			setManualCollapse(null);
		};
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);
	const selectedKey = useMemo(
		() => location.pathname.startsWith("/admin/reports") ? "/admin/reports"
			: menuItems.find((item) => item.key === location.pathname)?.key ?? "/admin",
		[location.pathname]
	);

	const navigation = (
		<Menu
			mode="inline"
			selectedKeys={[selectedKey]}
			items={menuItems.map((item) => ({
				...item,
				title: item.label,
				label: item.label,
			}))}
			onClick={({ key }) => {
				if (key === "/") navigate("/");
				else navigate(key);
				setMobileOpen(false);
			}}
		/>
	);

	return (
		<div className={`admin-shell${location.pathname === "/" ? " admin-shell--monitor" : ""}`}>
			<NavBar variant="management" collapsed={collapsed}
				onToggleSidebar={() => setManualCollapse(!collapsed)}
				onOpenMobileMenu={() => setMobileOpen(true)} />
			<Layout className="admin-body-layout">
				<Sider collapsible collapsed={collapsed} width={232} collapsedWidth={68} trigger={null} className="admin-sider">
					{navigation}
				</Sider>
				<Drawer
					title={<img className="admin-drawer-logo" src={theme === "light" ? logo : darkLogo} alt="Curovox" />}
					placement="left"
					onClose={() => setMobileOpen(false)}
					open={mobileOpen}
					className="admin-mobile-drawer"
					size={280}
				>
					{navigation}
				</Drawer>
				<Layout>
					<Content className="admin-content">{children ?? <Outlet />}</Content>
				</Layout>
			</Layout>
		</div>
	);
}
