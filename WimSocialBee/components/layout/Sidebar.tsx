"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useAuth } from "@/contexts/AuthContext";
import { Home, Users, Bot, Settings, LogOut, UserCog, ShieldAlert, Lightbulb, MessageCircleQuestion, X, FileText, Calendar, Clock, Heart, Briefcase, FlaskConical, Star, Mail, ChevronDown, ChevronUp, MessageSquare, Megaphone, Inbox } from "lucide-react";
import Image from "next/image";

const mainNavigation = [
  { name: "Feed", href: "/", icon: Home },
  { name: "My Network", href: "/network", icon: Users },
  { name: "Announcements", href: "/announcements", icon: Megaphone },
  { name: "Messages", href: "/messages", icon: MessageSquare },
  { name: "Request Desk", href: "/requests", icon: Inbox },
  { name: "Settings", href: "/settings", icon: Settings },
];

const peopleSystemNavigation = [
  { name: "ORHRM", href: "https://wimbee.orangehrmlive.com/auth/login", icon: Users },
  { name: "Insurance", href: "https://healthcare.magassur.com.tn/", icon: Heart },
];

const toolsNavigation = [
  { name: "AI Tools", href: "/ai-tools", icon: Bot },
  { name: "Useful Prompts", href: "/prompts", icon: Lightbulb },
  { name: "Ask Wimbee", href: "/ai-tools/assistant", icon: MessageCircleQuestion },
];

const salesNavigation = [
  { name: "Odoo", href: "http://51.83.98.64:8069/web/login#action=662&model=crm.lead&view_type=kanban&cids=1%2c50%2c48%2c51%2c49&menu_id=460", icon: FileText },
];

const managementNavigation = [
  { name: "Planner", href: "https://planner.cloud.microsoft/webui/v1/plan/5x75XOA6wEK4-E7-dPPsEpcAChmk?tid=7e4650c2-9248-4e2a-8dbf-43ff4371f49c", icon: Calendar },
  { name: "Management Committee", href: "https://wimbeetech.sharepoint.com/:f:/s/PILOTAGE_WIMBEE3.0/Ejg6lM9meuhOm0UQlE1iqzgBD6eWEBtpQJbzF3z3_eLZnA?e=Kvp0bT", icon: Users },
];

const csrNavigation = [
  { name: "Bravvo", href: "https://app.bravvo.io/", icon: Star },
];

const innovationLabNavigation = [
  { name: "Newsletter", href: "https://x21wg.mjt.lu/nl3/IsdJh9ximzTfkn_K11gqew?hl=fr#Wimbee%20%23newsletter%20%23April%20%23updates%20%23innovation", icon: Mail },
];

const adminNavigation = [
  { name: "User Management", href: "/admin/users", icon: UserCog, key: 'admin.users' },
  { name: "Role Management", href: "/admin/roles", icon: ShieldAlert, key: 'admin.roles' },
  { name: "Groups Management", href: "/admin/groups", icon: Users, key: 'admin.groups' },
  { name: "Announcements", href: "/admin/announcements", icon: Megaphone, key: 'admin.announcements' },
  { name: "AI Moderation", href: "/admin/moderation", icon: ShieldAlert, key: 'admin.moderation' },
  { name: "User Requests", href: "/admin/requests", icon: Inbox, key: 'admin.requests' },
];

interface SidebarProps {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export function Sidebar({ mobileMenuOpen, setMobileMenuOpen }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, status: authStatus } = useAuth();

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    menu: true,
    management: true,
    people: true,
    csr: true,
    sales: true,
    innovation: true,
    tools: true,
    admin: false,
  });

  const [permissions, setPermissions] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!currentUser?.email) {
      setPermissions(null);
      setIsLoaded(true);
      return;
    }

    let isMounted = true;
    const fetchPermissions = async () => {
      try {
        const { getAccessForCurrentUser } = await import("@/actions/role");
        const access = await getAccessForCurrentUser();

        if (!isMounted) return;

        if (access && Array.isArray(access.allowed_subcategories)) {
          setPermissions(access);
          return;
        }

        if (access && access.allowed_subcategories && typeof access.allowed_subcategories === 'string') {
          try {
            access.allowed_subcategories = JSON.parse(access.allowed_subcategories);
            setPermissions(access);
            return;
          } catch (e) {
            access.allowed_subcategories = [];
          }
        }

        setPermissions(access || null);
      } catch (error) {
        console.error("Failed to fetch sidebar permissions:", error);
      } finally {
        if (isMounted) setIsLoaded(true);
      }
    };

    setIsLoaded(false);
    fetchPermissions();

    return () => { isMounted = false; };
  }, [currentUser?.email]);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const normalizeAllowedSubs = (value: unknown): string[] => {
    if (Array.isArray(value)) {
      return value.filter((item): item is string => typeof item === "string");
    }
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed)
          ? parsed.filter((item): item is string => typeof item === "string")
          : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const isVisible = (sectionKey: string) => {
    if (authStatus !== 'authenticated' && !currentUser) return false;

    if (permissions?._admin) return true;
    if (!permissions) return true;

    const allowedSubs = normalizeAllowedSubs(permissions.allowed_subcategories)
      .map(value => value.trim().toLowerCase());
    if (allowedSubs.length === 0) return true;

    return allowedSubs.includes(sectionKey);
  };

  const showNavigationLoading = !currentUser || !isLoaded;

  const handleLogout = () => {
    signOut({ callbackUrl: "/login" });
  };

  const renderNavigationItem = (item: { name: string; href: string; icon: any }) => {
    const isActive = pathname === item.href;
    const isExternal = item.href.startsWith("http");
    return (
      <li key={item.name}>
        <Link
          href={item.href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          onClick={() => setMobileMenuOpen(false)}
          className={`group flex items-center rounded-xl p-2.5 transition-all duration-200 ${isActive
            ? "bg-accent text-accent-foreground shadow-md"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
        >
          <item.icon className={`h-5 w-5 ${isActive ? "text-accent-foreground" : "text-muted-foreground group-hover:text-foreground"}`} />
          <span className="ml-3 text-sm">{item.name}</span>
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 z-40 h-screen w-64 border-r border-border bg-card/80 backdrop-blur-xl transition-transform ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}>
        <div className="flex h-full flex-col px-3 py-4">
          <div className="mb-6 flex items-center justify-between px-2.5">
            <Link href="/">
              <img
                src="/image/logo/wimbee-logo.png"
                alt="WimBee Logo"
                width={180}
                height={50}
                style={{ display: "block" }}
              />
            </Link>
            {/* Mobile close button */}
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto -mx-3 px-3 space-y-6 scrollbar-hide">
            {showNavigationLoading ? (
              <div className="space-y-3 pt-2">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-10 animate-pulse rounded-xl bg-muted/60" />
                ))}
              </div>
            ) : (
              <>
                {isVisible('menu') && (
                  <div>
                    <button
                      onClick={() => toggleSection('menu')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Menu
                      {expandedSections.menu ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.menu && (
                      <ul className="space-y-1 font-medium">
                        {mainNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('management') && (
                  <div>
                    <button
                      onClick={() => toggleSection('management')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Management
                      {expandedSections.management ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.management && (
                      <ul className="space-y-1 font-medium">
                        {managementNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('people') && (
                  <div>
                    <button
                      onClick={() => toggleSection('people')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Wimbee'z People System
                      {expandedSections.people ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.people && (
                      <ul className="space-y-1 font-medium">
                        {peopleSystemNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('csr') && (
                  <div>
                    <button
                      onClick={() => toggleSection('csr')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      CSR
                      {expandedSections.csr ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.csr && (
                      <ul className="space-y-1 font-medium">
                        {csrNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('sales') && (
                  <div>
                    <button
                      onClick={() => toggleSection('sales')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Sales
                      {expandedSections.sales ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.sales && (
                      <ul className="space-y-1 font-medium">
                        {salesNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('innovation') && (
                  <div>
                    <button
                      onClick={() => toggleSection('innovation')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Innovation Lab
                      {expandedSections.innovation ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.innovation && (
                      <ul className="space-y-1 font-medium">
                        {innovationLabNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {isVisible('tools') && (
                  <div>
                    <button
                      onClick={() => toggleSection('tools')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      AI & Tools
                      {expandedSections.tools ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.tools && (
                      <ul className="space-y-1 font-medium">
                        {toolsNavigation.map(renderNavigationItem)}
                      </ul>
                    )}
                  </div>
                )}

                {permissions?._admin && (
                  <div>
                    <button
                      onClick={() => toggleSection('admin')}
                      className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                    >
                      Admin (Superusers)
                      {expandedSections.admin ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expandedSections.admin && (
                      <ul className="space-y-1 font-medium">
                        {adminNavigation.map(item => {
                          const key = (item as any).key;
                          const allowedAdmin = permissions._admin;
                          if (!allowedAdmin) return null;
                          return renderNavigationItem(item as any);
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {!permissions && authStatus === 'authenticated' && isLoaded && (
                  <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                    No navigation is available for this account yet.
                  </div>
                )}
              </>
            )}
          </div>


          <div className="mt-auto pt-4 border-t border-border">
            <button
              onClick={handleLogout}
              className="group flex w-full items-center rounded-xl p-3 text-muted-foreground transition-all duration-200 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/10"
            >
              <LogOut className="h-5 w-5 transition-colors group-hover:text-red-600" />
              <span className="ml-3">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
