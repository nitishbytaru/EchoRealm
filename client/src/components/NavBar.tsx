"use client";

import React, { useEffect } from "react";
import Handle from "@/components/Handle";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { LogOut, Moon, Sun, Pin, Search, Settings, User, Users } from "lucide-react";

import { useLiveUpdates } from "@/hooks/useLiveUpdates";
import { isUnreadRoom } from "@/lib/chats";
import { useLogout } from "@/hooks/useLogout";
import CountBadge from "@/components/CountBadge";
import { WORDMARK_SRC } from "@/components/brand/BrandMarks";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setIsMobile, setTheme, setIsChecked } from "@/store/slices/auth.slice";
import { RootState } from "@/store/store";
import { SECTIONS } from "@/lib/sections";
import { cn } from "@/lib/utils";

export const NavBar: React.FC = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { logout, isLoggingOut } = useLogout();

  const { user, isLoggedIn, theme } = useSelector((state: RootState) => state.auth);
  const isDark = theme === "dark" || theme === "business";
  const setDark = (dark: boolean) => {
    const next = dark ? "business" : "wireframe";
    dispatch(setTheme(next));
    dispatch(setIsChecked(dark));
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };
  const badgeOfPendingRequests = useSelector((state: RootState) => state.user.myFriendRequests.length);
  const newUnreadMessages = useSelector((state: RootState) => state.echoLink.myPrivateChatRooms.filter((room) => isUnreadRoom(room, state.auth.user?._id)).length);
  const unReadMumbles = useSelector((state: RootState) => state.echoMumble.Mumbles.filter((m) => m.mumbleStatus !== "read").length);

  useEffect(() => {
    const handleResize = () => dispatch(setIsMobile(window.innerWidth < 768));
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [dispatch]);

  useLiveUpdates(user);

  const badges: Record<string, { count: number; label: string; className: string }> = {
    links: { count: newUnreadMessages, label: "conversations with unread messages", className: "bg-destructive" },
    mumble: { count: unReadMumbles, label: "unread Mumbles", className: "bg-nb-accent" },
  };

  const activeIndex = SECTIONS.findIndex((s) => pathname.startsWith(s.match));
  const active = SECTIONS[activeIndex];
  const onProfile = pathname.startsWith("/profile");
  const initials = user?.username?.slice(0, 2).toUpperCase() ?? "ME";

  const menuLinks = [
    { href: "/profile/edit", label: "My profile", icon: User },
    { href: "/profile/mumbles", label: "Pinned Mumbles", icon: Pin },
    { href: "/profile/friends/list", label: "Friends", icon: Users },
    { href: "/profile/find-users", label: "Find people", icon: Search },
    { href: "/profile/account", label: "Settings", icon: Settings },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b-2 border-[var(--nb-line)] bg-card text-foreground">
        <div className="nb-stagger mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand: wordmark */}
          <Link href="/links" aria-label="EchoRealm home" className="flex shrink-0 items-center">
            <Image src={WORDMARK_SRC} alt="EchoRealm" width={928} height={250} priority className="h-8 w-auto -rotate-2 transition-transform duration-200 hover:rotate-0 sm:h-9" />
          </Link>

          {/* Sticker dock (tablet and up) */}
          {isLoggedIn && (
            <nav aria-label="Main" className="hidden md:block">
              <div className="relative grid grid-cols-3 rounded-2xl bg-muted p-1">
                <span
                  aria-hidden="true"
                  className={cn(
                    "nb-pill absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl border-2 border-[var(--nb-border-color)] shadow-[var(--nb-shadow-active)]",
                    active ? active.fill : "opacity-0"
                  )}
                  style={{ transform: `translateX(${Math.max(activeIndex, 0) * 100}%)` }}
                />
                {SECTIONS.map((section) => {
                  const Icon = section.icon;
                  const isActive = active?.key === section.key;
                  const badge = badges[section.key];
                  return (
                    <Link
                      key={section.key}
                      href={section.href}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "relative z-10 flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors duration-200 lg:px-5",
                        isActive ? "text-on-color" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span>{section.label}</span>
                      {badge && <CountBadge count={badge.count} label={badge.label} className={cn("static rounded-md shadow-[1px_1px_0_var(--nb-shadow-color)]", badge.className)} />}
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}

          {/* Theme + avatar menu */}
          <div className="flex shrink-0 items-center gap-3">
            {/* Phones have no account menu, so the theme switch lives here as a small icon button. */}
            <button
              type="button"
              onClick={() => setDark(!isDark)}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className={cn("flex size-10 items-center justify-center rounded-xl border-2 border-[var(--nb-border-color)] bg-card text-foreground shadow-[var(--nb-shadow-sm)] tap-interactive", user && "md:hidden")}
            >
              {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
            </button>

            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label={`Your account menu${badgeOfPendingRequests ? `, ${badgeOfPendingRequests} pending friend requests` : ""}`}
                      className={cn(
                        "nb-avatar-trigger relative hidden rounded-full md:block",
                        onProfile && "is-active"
                      )}
                    />
                  }
                >
                  <Avatar className="size-10 border-2 shadow-[var(--nb-shadow-sm)]">
                    <AvatarImage src={user?.avatar?.url} className="object-cover" />
                    <AvatarFallback className="bg-primary text-xs font-extrabold text-on-color">{initials}</AvatarFallback>
                  </Avatar>
                  <CountBadge count={badgeOfPendingRequests} label="pending friend requests" className="-top-1.5 -right-1.5 bg-nb-warning" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={10} className="w-64">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 normal-case tracking-normal text-foreground">
                      <Avatar>
                        <AvatarImage src={user?.avatar?.url} />
                        <AvatarFallback className="bg-primary text-xs font-bold text-on-color">{initials}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0">
                        {user?.username && <Handle name={user.username} size="md" className="max-w-full" />}
                        {user?.email && <span className="mt-0.5 block truncate text-xs font-medium text-muted-foreground">{user.email}</span>}
                      </span>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  {menuLinks.map(({ href, label, icon: Icon }) => (
                    <DropdownMenuItem key={href} onClick={() => router.push(href)}>
                      <Icon aria-hidden="true" />
                      {label}
                      {href === "/profile/friends/list" && badgeOfPendingRequests > 0 && (
                        <span className="ml-auto rounded-md border-[2px] border-[var(--nb-border-color)] bg-nb-warning px-1.5 text-xs font-bold text-on-color">
                          {badgeOfPendingRequests} new
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem closeOnClick={false} onClick={() => setDark(!isDark)} aria-label={isDark ? "Dark mode on. Switch to light" : "Dark mode off. Switch to dark"}>
                    {isDark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
                    Dark mode
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative ml-auto h-6 w-11 shrink-0 rounded-full border-2 border-[var(--nb-border-color)] transition-colors duration-200",
                        isDark ? "bg-nb-accent" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 size-4 rounded-full border-2 border-[var(--nb-border-color)] bg-primary transition-transform duration-200",
                          isDark && "translate-x-5"
                        )}
                      />
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" disabled={isLoggingOut} onClick={logout}>
                    <LogOut aria-hidden="true" />
                    {isLoggingOut ? "Logging out…" : "Log out"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* Phone bottom dock */}
      {isLoggedIn && (
        <nav
          aria-label="Main"
          className="nb-dock-up pb-safe fixed right-0 bottom-0 left-0 z-50 flex items-stretch justify-around border-t-2 border-[var(--nb-line)] bg-card md:hidden"
        >
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            const isActive = active?.key === section.key;
            const badge = badges[section.key];
            return (
              <Link
                key={section.key}
                href={section.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-1 flex-col items-center justify-center gap-1",
                  isActive ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-9 w-11 items-center justify-center rounded-xl transition-all duration-200",
                    isActive && cn(section.fill, "border-[2px] border-[var(--nb-border-color)] text-on-color shadow-[2px_2px_0_var(--nb-shadow-color)]")
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {badge && <CountBadge count={badge.count} label={badge.label} className={cn("-top-2 -right-2", badge.className)} />}
                </span>
                <span className="text-xs font-bold">{section.label.replace("Echo", "")}</span>
              </Link>
            );
          })}
          <Link
            href="/profile/edit"
            aria-current={onProfile ? "page" : undefined}
            className={cn(
              "relative flex h-16 flex-1 flex-col items-center justify-center gap-1",
              onProfile ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <span className="relative flex h-9 items-center">
              <Avatar size="sm" className={cn(onProfile && "ring-3 ring-nb-accent")}>
                <AvatarImage src={user?.avatar?.url} />
                <AvatarFallback className="bg-primary text-[0.65rem] font-bold text-on-color">{initials}</AvatarFallback>
              </Avatar>
              <CountBadge count={badgeOfPendingRequests} label="pending friend requests" className="-top-2 -right-3 bg-nb-warning" />
            </span>
            <span className="text-xs font-bold">Me</span>
          </Link>
        </nav>
      )}
    </>
  );
};

export default NavBar;
