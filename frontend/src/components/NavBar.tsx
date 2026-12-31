import { ChartPie, ChevronLeft, RotateCcw } from "lucide-react";
import { LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from "@ant-design/icons";
import { App as AntApp, Avatar, Button, Descriptions, Divider, Dropdown, Modal, Tag, Tooltip } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import LOGO from "../assets/logo/CurovoxPlusLogo.png";
import DarkLogo from "../assets/logo/DarkModeCurovoxPlusLogo.png"
import useAlert from "../context/useAlert";
import FullscreenToggle from "./FullscreenToggle";
import ResetConfirmModal from "./ResetConfirmModal";
import ThemeToggle from "./ThemeToggle";
import useTheme from "../context/Theme/useTheme";
import { useSession } from "../context/SessionContext";
import { apiRequest } from "../api/client";
import { getLoginPath } from "../auth/loginRoutes";

interface NavBarProps {
	variant?: "monitor" | "management";
	collapsed?: boolean;
	onToggleSidebar?: () => void;
	onOpenMobileMenu?: () => void;
}

const NavBar = ({ variant = "monitor", collapsed = false, onToggleSidebar, onOpenMobileMenu }: NavBarProps) => {
  const navigate = useNavigate();

  const management = variant === "management";
  const { identity, logout } = useSession();
  const { message } = AntApp.useApp();

  const { theme } = useTheme();

  const { connectionStatus, alerts, resetAlerts, monitorClientId } = useAlert();
  const resetAllowed = identity?.role === "super_admin"
    ? Boolean(monitorClientId)
    : identity?.resetPermission === "allowed";
  const resetAvailable = Boolean(identity && resetAllowed);
  const [showResetModal, setShowResetModal] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileState, setProfileState] = useState<{
    identityKey: string;
    profile: { email: string; clientName: string | null; clientCode: string | null } | null;
    error: string;
  } | null>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);

  const closeResetModal = useCallback((): void => {
    setShowResetModal(false);
  }, []);

  const isDashboard = useLocation().pathname;

  const handleNavigate = (): void => {
    if (isDashboard === "/") {
      // A Super Admin has no client-scoped dashboard; return to management.
      navigate(identity?.role === "super_admin" ? "/admin" : "/dashboard");
    } else if (isDashboard === "/dashboard") {
      navigate("/");
    } else if (isDashboard === "/reports") {
      navigate("/");
    } else {
      navigate(-1);
    }
  };

  // Never retain a previous tenant's location after monitoring scope changes.
  const locationName = identity ? alerts[0]?.location : undefined;

  const initials = identity?.name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join("") || "SA";
  const isClientUser = identity?.role === "user" && !management;
  const identityKey = identity ? `${identity.id}:${identity.role}:${identity.clientId ?? ""}` : "anonymous";
  const profileMatchesIdentity = profileState?.identityKey === identityKey;
  const profile = profileMatchesIdentity ? profileState.profile : null;
  const profileError = profileMatchesIdentity ? profileState.error : "";
  const profileLoading = accountOpen && isClientUser && !profile && !profileError;

  useEffect(() => {
    if (!accountOpen || !isClientUser || (profileMatchesIdentity && (profile || profileError))) return;
    const controller = new AbortController();
    void apiRequest<{ profile?: { email: string; clientName: string | null; clientCode: string | null } }>("/api/auth/profile", { signal: controller.signal })
      .then((payload) => {
        if (!payload.profile) throw new Error("Profile unavailable.");
        if (!controller.signal.aborted) {
          setProfileState({ identityKey, profile: payload.profile, error: "" });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setProfileState({
            identityKey,
            profile: null,
            error: error instanceof Error ? error.message : "Profile unavailable.",
          });
        }
      });
    return () => controller.abort();
  }, [accountOpen, identityKey, isClientUser, profile, profileError, profileMatchesIdentity]);

  useEffect(() => {
    if (!accountOpen || !isClientUser) return;

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (profileTriggerRef.current?.contains(target) || profileDropdownRef.current?.contains(target)) return;
      setAccountOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setAccountOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen, isClientUser]);

  const handleAccountOpenChange = (open: boolean): void => {
    if (open && profileMatchesIdentity && profileError) {
      setProfileState({ identityKey, profile: null, error: "" });
    }
    setAccountOpen(open);
  };

  const handleLogout = async (): Promise<void> => {
    if (logoutPending) return;
    setLogoutPending(true);
    try {
      await logout();
      setLogoutOpen(false);
      setAccountOpen(false);
       navigate(getLoginPath(identity), { replace: true });
    } catch {
      message.error("Unable to logout. Please try again.");
    } finally {
      setLogoutPending(false);
    }
  };

  return (
    <div className={`topbar w-full ${management || !identity ? "topbar-management" : ""}`}>
      <div className="topbar-left sm:gap-0 ">
        <div className="curovoxplusLogo">
          <img src={`${theme==="light"?LOGO:DarkLogo}`} className="rounded-sm" alt="LOGO" />
        </div>
         {identity && !management && <span className="topbar-title">Wireless Nurse Call Bell</span>}
      </div>

      {management && (
        <>
          <Button type="text" className="management-sidebar-toggle" aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={onToggleSidebar} />
          <Button type="text" className="management-mobile-toggle" aria-label="Open navigation"
            icon={<MenuUnfoldOutlined />} onClick={onOpenMobileMenu} />
        </>
      )}
      <div className="topbar-right">
        {identity && !management && <div className="status-bar">
          <div className={`status-dot ${connectionStatus}`} />
          <span className={`status-text ${connectionStatus}`}>{connectionStatus.toUpperCase()}</span>
        </div>}

        {identity && !management && <span className="topbar-badge">
          {alerts.length === 0 ? `NO ACTIVE ALERTS    ` : <span className="">{alerts.length} ACTIVE</span>}
        </span>}

        {identity && !management && resetAvailable && alerts.length > 0 && (
          <div className="reset-alerts-btn" onClick={() => setShowResetModal(true)}>
            <RotateCcw size={14} />
            Reset Alerts
          </div>
        )}

        {(identity && !management && locationName) && <span className="location-badge">{locationName}</span>}

        {identity && !management && <div onClick={handleNavigate} className={isDashboard === "/" ? "reports-badge" : "nav-back"}>
          {isDashboard === "/" ? (
            <>
              <ChartPie size={18} />
              Dashboard
            </>
          ) : (
            <>
              <ChevronLeft size={15} />
              <span className="relative right-1.5">Back</span>
            </>
          )}
        </div>}

        <FullscreenToggle />
        <ThemeToggle />
        {management && identity && (
          <Dropdown trigger={["click"]} open={accountOpen} onOpenChange={handleAccountOpenChange}
            menu={{ onKeyDown: (event) => {
              if (event.key === "Escape") setAccountOpen(false);
            }, items: [{
            key: "logout", icon: <LogoutOutlined />, label: "Logout",
             onClick: () => void logout().then(() => navigate(getLoginPath(identity), { replace: true })),
          }] }}>
            <button type="button" className="management-user" aria-label="Open user menu"
              aria-expanded={accountOpen} onKeyDown={(event) => {
                if (event.key === "Escape") setAccountOpen(false);
              }}>
              <Avatar size="small">{initials}</Avatar>
              <span className="management-user-copy">
                <strong>{identity.name}</strong>
                <Tag color="cyan">Super Admin</Tag>
              </span>
            </button>
          </Dropdown>
        )}
        {isClientUser && identity && (
          <div className="client-profile-anchor">
            <Tooltip title="My Profile">
              <Dropdown
              trigger={["click"]}
              placement="bottomRight"
              open={accountOpen}
              onOpenChange={handleAccountOpenChange}
              dropdownRender={() => (
                <div ref={profileDropdownRef} className="client-profile-dropdown" role="dialog" aria-label="My Profile">
                  <div className="client-profile-heading">
                    <Avatar className="client-profile-large-avatar" size={44}>{initials}</Avatar>
                    <div className="client-profile-heading-copy">
                      <strong>{identity.name}</strong>
                      <span>User</span>
                    </div>
                  </div>
                  <Divider />
                  {profileLoading ? (
                    <div className="client-profile-status">Loading profile…</div>
                  ) : profileError ? (
                    <div className="client-profile-status client-profile-error">{profileError}</div>
                  ) : (
                    <Descriptions className="client-profile-details" size="small" column={1} colon={false}>
                      <Descriptions.Item label="Email">
                        <span className="client-profile-value" title={profile?.email}>{profile?.email ?? "—"}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Client name">
                        <span className="client-profile-value" title={profile?.clientName ?? undefined}>{profile?.clientName ?? "—"}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Client code">
                        <span className="client-profile-value">{profile?.clientCode ?? identity.clientCode ?? "—"}</span>
                      </Descriptions.Item>
                    </Descriptions>
                  )}
                  <Divider />
                  <button
                    type="button"
                    className="client-profile-logout"
                    onClick={() => {
                      setAccountOpen(false);
                      setLogoutOpen(true);
                    }}
                    disabled={logoutPending}
                  >
                    <LogoutOutlined />
                    Logout
                  </button>
                </div>
              )}
              >
                <button
                  ref={profileTriggerRef}
                  type="button"
                  className="client-profile-trigger"
                  aria-label="Open profile menu"
                  aria-expanded={accountOpen}
                >
                  <Avatar className="client-profile-avatar" size={32}>{initials}</Avatar>
                </button>
              </Dropdown>
            </Tooltip>
          </div>
        )}
      </div>

      <ResetConfirmModal
        isOpen={showResetModal}
        onConfirm={() => {
          setShowResetModal(false);
          resetAlerts();
        }}
        onCancel={closeResetModal}
      />
      {isClientUser && (
        <Modal
          className="client-logout-modal"
          centered
          title="Confirm Logout"
          open={logoutOpen}
          confirmLoading={logoutPending}
          okText="Logout"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
          onCancel={() => {
            if (!logoutPending) setLogoutOpen(false);
          }}
          onOk={() => void handleLogout()}
        >
          Are you sure you want to logout? Live monitoring will stop on this device.
        </Modal>
      )}
    </div>
  );
};

export default NavBar;
