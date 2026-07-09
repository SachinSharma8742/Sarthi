# Deep Codebase Breakdown: SachinSharma8742/Sarthi

## 1) Executive architecture map

### Runtime architecture (actual code)
- **Framework shell**: Next.js 14 App Router (`app/layout.tsx`, `app/page.tsx`, `app/dashboard/page.tsx`, `app/authority/page.tsx`).
- **Client-heavy rendering model**: Primary pages are marked `"use client"`; auth, map/globe, and dashboard orchestration run in browser components.
- **Backend/API layer**: Route Handlers under `app/api/**/route.ts` implement auth, location ingestion, alerts, zones, breach detection, dashboard stats, and token generation.
- **Data layer**: MongoDB helper + operation modules (`lib/mongodb.ts`, `lib/database-operations.ts`, `lib/auth-server.ts`).
- **Realtime layer status**: `lib/websocket-server.ts` provides Socket.IO manager, but frontend currently simulates websocket state (`hooks/use-websocket.ts`) and relies mostly on polling/API calls.
- **Middleware status**: `middleware.ts` is present but no matcher routes are configured; it is not enforcing protections.

### Request/render flow
1. HTTP request hits Next.js runtime.
2. `middleware.ts` runs (currently pass-through, no route matchers).
3. For page routes, App Router resolves file in `app/**/page.tsx`; for APIs, App Router resolves `app/api/**/route.ts`.
4. Layout shell (`app/layout.tsx`) injects global CSS + Mapbox script/CSS.
5. Client components mount, then contexts/hooks trigger auth verification, geolocation, polling, and API requests.
6. API handlers call `lib/*` helpers, which call MongoDB collections and return JSON.
7. UI rerenders from fetched state (tourist map, authority dashboard, alerts/zones/breach indicators).

```text
Browser Request
   |
   v
Next.js App Router
   |
   +--> middleware.ts (currently no-op, matcher=[])
   |
   +--> Page route (app/**/page.tsx) ------------------------------+
   |                                                              |
   |                 Root layout (app/layout.tsx)                 |
   |                      + global CSS/script                      |
   |                                                              |
   |     Client state graph: contexts -> hooks -> components       |
   |           |                         |                          |
   |           +--> fetch('/api/...') ---+--------------------------+
   |
   +--> API route (app/api/**/route.ts)
             |
             +--> auth/db/security helpers (lib/*.ts)
                       |
                       +--> MongoDB (tourists, alerts, zones, locations, authorities)
```

## 2) Tech stack with proof

### Next.js architecture and routing model
- **Usage**: App Router pages + route handlers.
- **Proof**: `app/layout.tsx`, `app/page.tsx`, `app/dashboard/page.tsx`, `app/authority/page.tsx`, and all `app/api/**/route.ts`.
- **Config values**: `next.config.mjs` sets `eslint.ignoreDuringBuilds=true`, `typescript.ignoreBuildErrors=true`, and `images.unoptimized=true` (build can ship despite lint/type errors).

### TypeScript config strategy
- **Usage**: strict TS with Next plugin and path aliasing.
- **Proof**: `tsconfig.json`.
- **Key values/effects**: `strict:true`; `moduleResolution:"bundler"`; `noEmit:true`; alias `@/* -> ./*`; `allowJs:true` allows mixed TS/JS sources.

### Styling pipeline (Tailwind/PostCSS)
- **Usage**: Tailwind v4 via CSS imports + PostCSS plugin + shadcn token variables.
- **Proof**: `app/globals.css`, `styles/globals.css`, `postcss.config.mjs`.
- **Key values/effects**: `@tailwindcss/postcss` plugin; CSS custom properties for design tokens; `tw-animate-css` imported for animation utilities.

### Component/design system config
- **Usage**: shadcn/ui + Radix wrappers in `components/ui/*`.
- **Proof/config**: `components.json` (`style:new-york`, `rsc:true`, aliases for `ui`, `components`, `lib`, `hooks`; Tailwind CSS source `app/globals.css`).

### Build/dev scripts and package manager behavior
- **Usage**: Next scripts in `package.json`: `dev`, `build`, `start`, `lint`.
- **Package manager evidence**: both `package-lock.json` and `pnpm-lock.yaml` exist, but npm lock + npm scripts imply npm is first-class while pnpm is also supported.

### Middleware behavior
- **Proof**: `middleware.ts`.
- **Effect**: `matcher: []` means no routes are targeted; middleware returns `NextResponse.next()` for all executions.

### Mobile-app subproject stack
- **Found**: `mobile-app/Saarthi.apk`, `mobile-app/app-release.apk` binaries only.
- **Not found in code**: Android source (`build.gradle`, Kotlin/Java, React Native/Flutter source) is absent, so implementation stack cannot be validated from repository contents.

## 3) Directory-by-directory module breakdown

### app/
- **Purpose**: Pages and route handlers. `app/page.tsx` (tourist), `app/dashboard/page.tsx` (authority dashboard), `app/authority/page.tsx` (standalone login page), and `app/api/**` REST-like handlers.
- **Internal structure / boundaries**: Depends on `components/`, `contexts/`, `hooks/`, `lib/`. Exposes page/route entrypoints.
- **Dependency direction**: `app -> components/lib/contexts/hooks`. Minimal inbound because App Router calls entry files directly.
- **Anti-patterns (observed)**: Client-heavy pages in App Router reduce server-component benefits; duplicated location updates from multiple components.

### components/
- **Purpose**: UI composition + map/globe + forms + dashboard widgets.
- **Internal structure / boundaries**: Top-level feature components consume contexts/hooks/lib models; `components/ui/*` are low-level reusable primitives.
- **Dependency direction**: Mostly `components -> lib` and `components -> contexts/hooks`; pages import these.
- **Anti-patterns (observed)**: Several map components manipulate DOM/Mapbox directly; some obsolete/unwired components remain (`authority-map.tsx`, `authority-login.tsx`).

### contexts/
- **Purpose**: Global auth state providers for tourist and authority flows.
- **Internal structure / boundaries**: Auth context manages token persistence, login/register/verify/toggle SOS.
- **Dependency direction**: `app/components -> contexts`; `contexts -> lib` types.
- **Anti-patterns (observed)**: Authority context currently mock-based and disconnected from backend authority API route.

### hooks/
- **Purpose**: Cross-component browser behavior wrappers (geolocation, toast store, websocket simulation).
- **Internal structure / boundaries**: `use-geolocation`, `use-toast`, `use-websocket`, `use-mobile`.
- **Dependency direction**: Used by components/pages and contexts; depends on browser globals.
- **Anti-patterns (observed)**: `use-websocket` is simulated (not true socket transport).

### lib/
- **Purpose**: Server and shared logic: db, auth, models, security, utility classes, websocket server.
- **Internal structure / boundaries**: API handlers call these helpers for persistence/security.
- **Dependency direction**: `app/api` + components import lib modules; `lib` is dependency hub.
- **Anti-patterns (observed)**: Some modules overlap in responsibility (`auth-middleware.ts` vs `auth-server.ts`); relaxed env defaults may mask insecure setup.

### styles/
- **Purpose**: Additional global style file mirroring app globals.
- **Internal structure / boundaries**: No strong imports in runtime graph from app; app uses `app/globals.css`.
- **Dependency direction**: Low inbound.
- **Anti-patterns (observed)**: Likely redundant duplicate of `app/globals.css`.

### scripts/
- **Purpose**: Operational DB setup scripts (indexes and zones seed).
- **Internal structure / boundaries**: Run manually via Node with `MONGODB_URI`.
- **Dependency direction**: Infra-only; not imported by app runtime.
- **Anti-patterns (observed)**: Index definitions include fields inconsistent with current schema in places (`lastKnownLocation.*`, `geometry`).

### docs/
- **Purpose**: Schema documentation (`DATABASE.md`) plus generated deep-dive artifacts.
- **Internal structure / boundaries**: Human-facing docs only.
- **Dependency direction**: No runtime dependencies.
- **Anti-patterns (observed)**: Documentation partially lags implementation (field names differ in code paths).

### mobile-app/
- **Purpose**: Prebuilt APK artifacts for demo/testing.
- **Internal structure / boundaries**: No source modules present.
- **Dependency direction**: No import relationships with web app.
- **Anti-patterns (observed)**: Cannot validate internal mobile implementation; only binary delivery.

### public/
- **Purpose**: Static placeholder assets for UI.
- **Internal structure / boundaries**: Served by Next static file pipeline when referenced.
- **Dependency direction**: No direct import graph edges detected in source set.
- **Anti-patterns (observed)**: Mostly scaffolding assets.

## 4) File-by-file analysis (critical)

> Table includes all repository source/config/doc files analyzed for runtime behavior (excluding lockfiles and binary assets not parseable as text).

| File | Role | Key exports/functions | Who calls it | What it calls | Runtime side effects | Notes |
|---|---|---|---|---|---|---|
| `README.md` | config | — | — | — | — | Project/runtime tool configuration. |
| `components.json` | config | — | — | — | — | Project/runtime tool configuration. |
| `middleware.ts` | config | config, middleware | — | — | — | Middleware is effectively disabled (`matcher: []`, always `NextResponse.next()`). |
| `next.config.mjs` | config | default | — | — | — | Build ignores ESLint + TypeScript errors during `next build`. |
| `package.json` | config | — | — | — | — | Project/runtime tool configuration. |
| `postcss.config.mjs` | config | default | — | — | — | Project/runtime tool configuration. |
| `tsconfig.json` | config | — | — | — | — | Project/runtime tool configuration. |
| `app/api/alerts/route.ts` | api-route | DELETE, GET, POST, PUT, dynamic | — | lib/database-operations.ts | — | Route handler for App Router API surface. |
| `app/api/auth/authority/signin/route.ts` | api-route | POST, dynamic | — | lib/auth-server.ts, lib/security.ts | — | Route handler for App Router API surface. |
| `app/api/auth/signin/route.ts` | api-route | POST | — | lib/auth-server.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/auth/signup/route.ts` | api-route | POST | — | lib/auth-server.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/auth/toggle-sos/route.ts` | api-route | POST, dynamic | — | lib/auth-server.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/auth/verify/route.ts` | api-route | GET, dynamic | — | lib/auth-server.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/breach-detection/route.ts` | api-route | POST, dynamic | — | lib/database-operations.ts, lib/models.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/dashboard/stats/route.ts` | api-route | GET, dynamic | — | lib/database-operations.ts | — | Route handler for App Router API surface. |
| `app/api/generate-token/route.ts` | api-route | POST, dynamic | — | lib/auth-server.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/api/location/route.ts` | api-route | POST, dynamic | — | lib/auth-server.ts, lib/database-operations.ts, lib/websocket-server.ts | — | Route handler for App Router API surface. |
| `app/api/locations/[userId]/route.ts` | api-route | GET, dynamic | — | lib/auth-server.ts, lib/database-operations.ts | — | Route handler for App Router API surface. |
| `app/api/sos/route.ts` | api-route | POST, dynamic | — | lib/auth-server.ts, lib/database-operations.ts, lib/mongodb.ts (+1) | mongodb operations | Route handler for App Router API surface. |
| `app/api/tourists/route.ts` | api-route | GET, dynamic | — | lib/database-operations.ts | — | Route handler for App Router API surface. |
| `app/api/zones/route.ts` | api-route | DELETE, GET, POST, PUT | — | lib/models.ts, lib/mongodb.ts | mongodb operations | Route handler for App Router API surface. |
| `app/authority/page.tsx` | app-route | AuthorityPage, default | — | components/ui/alert.tsx, components/ui/button.tsx, components/ui/card.tsx (+2) | — | Hardcoded credential check (`sachin`/`sher`) and client-side gate only. |
| `app/dashboard/page.tsx` | app-route | AuthorityDashboard, default | — | components/enhanced-authority-map.tsx, components/globe.tsx, components/ui/badge.tsx (+7) | network requests, interval timers | App Router page/layout entrypoint. |
| `app/globals.css` | app-route | — | app/layout.tsx | — | — | App Router page/layout entrypoint. |
| `app/layout.tsx` | app-route | RootLayout, default, metadata | — | app/globals.css | — | App Router page/layout entrypoint. |
| `app/page.tsx` | app-route | Home, default | — | components/auth-guard.tsx, components/auth-modal.tsx, components/dashboard-sidebar.tsx (+8) | network requests, local storage, timeouts | App Router page/layout entrypoint. |
| `components/auth-guard.tsx` | component | AuthGuard | app/page.tsx | contexts/auth-context.tsx | — | Feature-level client component. |
| `components/auth-modal.tsx` | component | AuthModal | app/page.tsx | components/tourist-login.tsx, components/tourist-register.tsx | — | Feature-level client component. |
| `components/authority-login.tsx` | component | AuthorityLogin | — | components/ui/alert.tsx, components/ui/button.tsx, components/ui/card.tsx (+3) | — | Feature-level client component. |
| `components/authority-map.tsx` | component | AuthorityMap, default | — | lib/models.ts | timeouts, env reads | Feature-level client component. |
| `components/connection-status-panel.tsx` | component | ConnectionStatusPanel | components/tourist-panel.tsx | components/ui/badge.tsx, components/ui/button.tsx, components/ui/card.tsx (+4) | network requests, local storage | References `tourist.latitude/longitude` fields that are not in main tourist model. |
| `components/dashboard-sidebar.tsx` | component | DashboardSidebar | app/page.tsx | components/tourist-panel.tsx, components/ui/button.tsx, contexts/auth-context.tsx | — | Feature-level client component. |
| `components/enhanced-authority-map.tsx` | component | EnhancedAuthorityMap, default | app/dashboard/page.tsx | components/ui/button.tsx, components/ui/label.tsx, components/ui/switch.tsx (+3) | network requests, interval timers, timeouts (+1) | Feature-level client component. |
| `components/geofence-alert-banner.tsx` | component | GeofenceAlertBanner | app/page.tsx | contexts/auth-context.tsx | network requests, local storage, interval timers | Feature-level client component. |
| `components/globe.tsx` | component | GlobeComponent, default | app/dashboard/page.tsx, app/page.tsx | contexts/auth-context.tsx, hooks/use-geolocation.ts, lib/models.ts | network requests, timeouts, browser alerts | Feature-level client component. |
| `components/location-tracker.tsx` | component | LocationTracker | app/page.tsx | contexts/auth-context.tsx, hooks/use-geolocation.ts | network requests, local storage, interval timers | Feature-level client component. |
| `components/map-view.tsx` | component | MapView, default | app/page.tsx | components/ui/button.tsx, components/zone-visualization.tsx, contexts/auth-context.tsx (+1) | network requests, env reads | Uses singleton Mapbox instance + dynamic zone rendering with inconsistent zone field assumptions (`id`, `safe`). |
| `components/place-search.tsx` | component | PlaceSearch, default | app/page.tsx | components/ui/button.tsx | network requests, timeouts | Feature-level client component. |
| `components/sos-button.tsx` | component | SOSButton | app/page.tsx | components/ui/button.tsx, contexts/auth-context.tsx, hooks/use-geolocation.ts | network requests, local storage, browser alerts | Feature-level client component. |
| `components/theme-provider.tsx` | component | ThemeProvider | — | — | — | Feature-level client component. |
| `components/tourist-login.tsx` | component | TouristLogin | components/auth-modal.tsx | components/ui/alert.tsx, components/ui/button.tsx, components/ui/card.tsx (+3) | — | Feature-level client component. |
| `components/tourist-panel.tsx` | component | TouristPanel | components/dashboard-sidebar.tsx | components/connection-status-panel.tsx, components/ui/badge.tsx, components/ui/button.tsx (+3) | network requests, local storage, interval timers (+1) | Feature-level client component. |
| `components/tourist-register.tsx` | component | TouristRegister | components/auth-modal.tsx | components/ui/alert.tsx, components/ui/button.tsx, components/ui/card.tsx (+4) | — | Feature-level client component. |
| `components/ui/accordion.tsx` | ui-component | Accordion, AccordionContent, AccordionItem, AccordionTrigger | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/alert-dialog.tsx` | ui-component | AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription (+6) | components/zone-management-panel.tsx | components/ui/button.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/alert.tsx` | ui-component | Alert, AlertDescription, AlertTitle | app/authority/page.tsx, components/authority-login.tsx, components/tourist-login.tsx (+1) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/aspect-ratio.tsx` | ui-component | AspectRatio | — | — | — | shadcn/Radix wrapper component. |
| `components/ui/avatar.tsx` | ui-component | Avatar, AvatarFallback, AvatarImage | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/badge.tsx` | ui-component | Badge, badgeVariants | app/dashboard/page.tsx, components/connection-status-panel.tsx, components/tourist-panel.tsx (+2) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/breadcrumb.tsx` | ui-component | Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList (+2) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/button.tsx` | ui-component | Button, buttonVariants | app/authority/page.tsx, app/dashboard/page.tsx, components/authority-login.tsx (+16) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/calendar.tsx` | ui-component | Calendar, CalendarDayButton | — | components/ui/button.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/card.tsx` | ui-component | Card, CardAction, CardContent, CardDescription, CardFooter (+2) | app/authority/page.tsx, app/dashboard/page.tsx, components/authority-login.tsx (+5) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/carousel.tsx` | ui-component | Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious (+1) | — | components/ui/button.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/chart.tsx` | ui-component | ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartStyle (+2) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/checkbox.tsx` | ui-component | Checkbox | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/collapsible.tsx` | ui-component | Collapsible, CollapsibleContent, CollapsibleTrigger | — | — | — | shadcn/Radix wrapper component. |
| `components/ui/command.tsx` | ui-component | Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput (+4) | — | components/ui/dialog.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/context-menu.tsx` | ui-component | ContextMenu, ContextMenuCheckboxItem, ContextMenuContent, ContextMenuGroup, ContextMenuItem (+10) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/dialog.tsx` | ui-component | Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter (+5) | components/ui/command.tsx, components/zone-drawing-tool.tsx, components/zone-management-panel.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/drawer.tsx` | ui-component | Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter (+5) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/dropdown-menu.tsx` | ui-component | DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem (+10) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/form.tsx` | ui-component | Form, FormControl, FormDescription, FormField, FormItem (+3) | — | components/ui/label.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/hover-card.tsx` | ui-component | HoverCard, HoverCardContent, HoverCardTrigger | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/input-otp.tsx` | ui-component | InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/input.tsx` | ui-component | Input | app/authority/page.tsx, components/authority-login.tsx, components/connection-status-panel.tsx (+5) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/label.tsx` | ui-component | Label | app/authority/page.tsx, components/authority-login.tsx, components/connection-status-panel.tsx (+6) | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/menubar.tsx` | ui-component | Menubar, MenubarCheckboxItem, MenubarContent, MenubarGroup, MenubarItem (+11) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/navigation-menu.tsx` | ui-component | NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuItem, NavigationMenuLink (+4) | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/pagination.tsx` | ui-component | Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink (+2) | — | components/ui/button.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/popover.tsx` | ui-component | Popover, PopoverAnchor, PopoverContent, PopoverTrigger | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/progress.tsx` | ui-component | Progress | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/radio-group.tsx` | ui-component | RadioGroup, RadioGroupItem | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/resizable.tsx` | ui-component | ResizableHandle, ResizablePanel, ResizablePanelGroup | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/scroll-area.tsx` | ui-component | ScrollArea, ScrollBar | components/zone-management-panel.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/select.tsx` | ui-component | Select, SelectContent, SelectGroup, SelectItem, SelectLabel (+5) | components/tourist-register.tsx, components/zone-drawing-tool.tsx, components/zone-management-panel.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/separator.tsx` | ui-component | Separator | components/ui/sidebar.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/sheet.tsx` | ui-component | Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter (+3) | components/ui/sidebar.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/sidebar.tsx` | ui-component | Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction (+19) | — | components/ui/button.tsx, components/ui/input.tsx, components/ui/separator.tsx (+5) | cookie reads/writes | shadcn/Radix wrapper component. |
| `components/ui/skeleton.tsx` | ui-component | Skeleton | components/ui/sidebar.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/slider.tsx` | ui-component | Slider | — | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/sonner.tsx` | ui-component | Toaster | — | — | — | shadcn/Radix wrapper component. |
| `components/ui/switch.tsx` | ui-component | Switch | app/dashboard/page.tsx, components/enhanced-authority-map.tsx, components/zone-management-panel.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/table.tsx` | ui-component | Table, TableBody, TableCaption, TableCell, TableFooter (+3) | app/dashboard/page.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/tabs.tsx` | ui-component | Tabs, TabsContent, TabsList, TabsTrigger | app/dashboard/page.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/textarea.tsx` | ui-component | Textarea | components/zone-drawing-tool.tsx, components/zone-management-panel.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/toast.tsx` | ui-component | Toast, ToastAction, ToastClose, ToastDescription, ToastProvider (+4) | components/ui/toaster.tsx, components/ui/use-toast.ts, hooks/use-toast.ts | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/toaster.tsx` | ui-component | Toaster | — | components/ui/toast.tsx, hooks/use-toast.ts | — | shadcn/Radix wrapper component. |
| `components/ui/toggle-group.tsx` | ui-component | ToggleGroup, ToggleGroupItem | — | components/ui/toggle.tsx, lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/toggle.tsx` | ui-component | Toggle, toggleVariants | components/ui/toggle-group.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/tooltip.tsx` | ui-component | Tooltip, TooltipContent, TooltipProvider, TooltipTrigger | components/ui/sidebar.tsx | lib/utils.ts | — | shadcn/Radix wrapper component. |
| `components/ui/use-mobile.tsx` | ui-component | useIsMobile | — | — | — | shadcn/Radix wrapper component. |
| `components/ui/use-toast.ts` | ui-component | reducer, toast, useToast | — | components/ui/toast.tsx | timeouts | shadcn/Radix wrapper component. |
| `components/zone-drawing-tool.tsx` | component | ZoneDrawingTool | components/enhanced-authority-map.tsx | components/ui/badge.tsx, components/ui/button.tsx, components/ui/dialog.tsx (+5) | network requests, browser alerts | Feature-level client component. |
| `components/zone-management-panel.tsx` | component | ZoneManagementPanel | app/dashboard/page.tsx | components/ui/alert-dialog.tsx, components/ui/badge.tsx, components/ui/button.tsx (+9) | network requests, browser alerts | Feature-level client component. |
| `components/zone-visualization.tsx` | component | ZoneVisualization | components/enhanced-authority-map.tsx, components/map-view.tsx | lib/models.ts | — | Feature-level client component. |
| `contexts/auth-context.tsx` | context | AuthProvider, useAuth | app/page.tsx, components/auth-guard.tsx, components/connection-status-panel.tsx (+10) | lib/auth-client.ts | network requests, local storage, cookie reads/writes | General repository file. |
| `contexts/authority-context.tsx` | context | AuthorityProvider, useAuthority | components/authority-login.tsx | — | local storage, cookie reads/writes | Mock authority auth state; does not call backend authority signin API. |
| `hooks/use-geolocation.ts` | hook | useGeolocation | app/page.tsx, components/globe.tsx, components/location-tracker.tsx (+2) | contexts/auth-context.tsx | geolocation access | General repository file. |
| `hooks/use-mobile.ts` | hook | useIsMobile | components/ui/sidebar.tsx | — | — | General repository file. |
| `hooks/use-toast.ts` | hook | reducer, toast, useToast | components/connection-status-panel.tsx, components/ui/toaster.tsx | components/ui/toast.tsx | timeouts | General repository file. |
| `hooks/use-websocket.ts` | hook | useWebSocket | — | — | timeouts | General repository file. |
| `lib/auth-client.ts` | library | Authority, EnhancedTourist, Tourist, sanitizeInput, validateEmail (+2) | contexts/auth-context.tsx | — | env reads | Shared server/client utility module. |
| `lib/auth-middleware.ts` | library | verifyToken | — | lib/env.ts | — | Shared server/client utility module. |
| `lib/auth-server.ts` | library | Authority, EnhancedTourist, Tourist, checkRateLimit, comparePassword (+10) | app/api/auth/authority/signin/route.ts, app/api/auth/signin/route.ts, app/api/auth/signup/route.ts (+7) | lib/env.ts, lib/mongodb.ts | mongodb operations | Shared server/client utility module. |
| `lib/database-operations.ts` | library | createAlert, createTourist, deleteAlert, findAuthorityByEmail, findTouristByEmail (+10) | app/api/alerts/route.ts, app/api/breach-detection/route.ts, app/api/dashboard/stats/route.ts (+4) | lib/models.ts, lib/mongodb.ts | mongodb operations | Shared server/client utility module. |
| `lib/env.ts` | library | env, validateEnvironment | lib/auth-middleware.ts, lib/auth-server.ts | — | env reads | Fallback JWT secret exists for non-production runs. |
| `lib/models.ts` | library | Alert, ApiResponse, Authority, DashboardStats, LocationHistory (+3) | app/api/breach-detection/route.ts, app/api/zones/route.ts, app/dashboard/page.tsx (+9) | — | — | Shared server/client utility module. |
| `lib/mongodb.ts` | library | connectToDatabase, default, getDatabase | app/api/auth/signin/route.ts, app/api/auth/signup/route.ts, app/api/auth/toggle-sos/route.ts (+7) | — | mongodb client connection, env reads | Shared server/client utility module. |
| `lib/security.ts` | library | SecurityUtils, logSecurityEvent | app/api/auth/authority/signin/route.ts | — | — | Shared server/client utility module. |
| `lib/utils.ts` | library | cn | components/ui/accordion.tsx, components/ui/alert-dialog.tsx, components/ui/alert.tsx (+41) | — | — | Shared server/client utility module. |
| `lib/websocket-server.ts` | library | WebSocketManager, getWebSocketManager, initializeWebSocket | app/api/location/route.ts, app/api/sos/route.ts | lib/auth-server.ts, lib/models.ts | env reads | Shared server/client utility module. |
| `styles/globals.css` | style | — | — | — | — | Global style/token definitions. |
| `scripts/setup-enhanced-mongodb-indexes.js` | script | — | — | — | mongodb client connection, mongodb operations, env reads | Manual operational script, not runtime-imported. |
| `scripts/setup-mongodb-indexes.js` | script | — | — | — | mongodb client connection, mongodb operations, env reads | Manual operational script, not runtime-imported. |
| `scripts/setup-zones-collection.js` | script | — | — | — | mongodb client connection, mongodb operations, env reads | Manual operational script, not runtime-imported. |
| `docs/DATABASE.md` | documentation | — | — | — | — | Documentation artifact. |
| `public/placeholder-logo.png` | asset | — | — | — | — | Static asset file. |
| `public/placeholder-logo.svg` | asset | — | — | — | — | Static asset file. |
| `public/placeholder-user.jpg` | asset | — | — | — | — | Static asset file. |
| `public/placeholder.jpg` | asset | — | — | — | — | Static asset file. |
| `public/placeholder.svg` | asset | — | — | — | — | Static asset file. |
| `mobile-app/Saarthi.apk` | mobile-binary | — | — | — | — | Binary artifact only; source code not found in repository. |
| `mobile-app/app-release.apk` | mobile-binary | — | — | — | — | Binary artifact only; source code not found in repository. |
| `System Architecture.png` | other | — | — | — | — | General repository file. |

## 5) Feature-to-implementation mapping
- **Auth/protection flow**: Tourist auth via `contexts/auth-context.tsx` -> `/api/auth/signin` (`app/api/auth/signin/route.ts`) or `/api/auth/signup` (`app/api/auth/signup/route.ts`) -> JWT helpers in `lib/auth-server.ts`; guard UI via `components/auth-guard.tsx`; token verify via `/api/auth/verify` (`app/api/auth/verify/route.ts`).
- **Authority auth flow**: Backend endpoint exists at `app/api/auth/authority/signin/route.ts`, but active UI route `app/authority/page.tsx` and `contexts/authority-context.tsx` use hardcoded/mock credentials in client code.
- **Navigation/routing**: App Router pages `app/page.tsx`, `app/dashboard/page.tsx`, `app/authority/page.tsx`; programmatic push in `app/authority/page.tsx` (`router.push('/dashboard')`).
- **Data fetching**: Dashboard polling in `app/dashboard/page.tsx` (`fetchDashboardData`); map/zone polling via SWR in `components/map-view.tsx` and manual fetch in `components/enhanced-authority-map.tsx`, `components/zone-management-panel.tsx`.
- **Form handling**: Tourist login/register forms in `components/tourist-login.tsx`, `components/tourist-register.tsx`; zone CRUD forms in `components/zone-management-panel.tsx`; zone draw form in `components/zone-drawing-tool.tsx`.
- **State sharing**: Global tourist session via `AuthProvider` (`contexts/auth-context.tsx`); local state-driven dashboard/map coordination in page components.
- **UI composition**: Root page composes `AuthGuard`, `AuthModal`, `Globe`, `MapView`, `DashboardSidebar`, `SOSButton`; authority dashboard composes `EnhancedAuthorityMap` + `ZoneManagementPanel`.
- **Error/loading boundaries**: Spinner and fallback UI in `components/auth-guard.tsx`, `app/dashboard/page.tsx` error branch, dynamic import loading placeholders in `app/dashboard/page.tsx`.
- **API integration**: API handlers delegate to `lib/database-operations.ts`, `lib/auth-server.ts`, `lib/mongodb.ts`, plus security helper use in authority signin route.
- **Background/scheduled/script tasks**: Breach detection timer every 10s in `components/enhanced-authority-map.tsx`; location refresh every 5s in `components/location-tracker.tsx` and `components/tourist-panel.tsx`; operational setup scripts under `scripts/*.js`.

## 6) End-to-end flow traces
### Flow A: First tourist page load + authentication gate
1. Request `/` -> App Router loads `app/layout.tsx` and `app/page.tsx`.
2. `app/page.tsx` mounts `AuthProvider` (`contexts/auth-context.tsx`).
3. Auth context reads `localStorage.tourist_token`; if present, calls `GET /api/auth/verify` (`app/api/auth/verify/route.ts`).
4. Verify route decodes JWT via `lib/auth-server.ts::verifyToken`, fetches tourist document via `lib/mongodb.ts::getDatabase`.
5. On success, context sets `tourist`; `AuthGuard` (`components/auth-guard.tsx`) renders `GlobeApp`; otherwise renders `AuthModal`.

### Flow B: SOS activation
1. User clicks SOS in `components/sos-button.tsx::handleSOSClick`.
2. Component optimistically toggles state through `contexts/auth-context.tsx::toggleSOS` -> `POST /api/auth/toggle-sos`.
3. Then sends `POST /api/sos` (`app/api/sos/route.ts`) with bearer token.
4. SOS route verifies tourist token (`lib/auth-server.ts::verifyToken`), reads tourist, updates location/status (`lib/database-operations.ts::updateTouristLocation`), creates alert (`createAlert`).
5. Dashboard clients polling `/api/alerts` observe new unresolved SOS alert and rerender (`app/dashboard/page.tsx`).

### Flow C: Authority breach detection + map update
1. `components/enhanced-authority-map.tsx` starts interval every 10s.
2. Interval calls `POST /api/breach-detection` (`app/api/breach-detection/route.ts`).
3. Route loads tourists/zones from MongoDB (`lib/mongodb.ts`), runs point-in-polygon checks, writes tourist zone/breach fields, creates/resolves geofence alerts via `lib/database-operations.ts`.
4. Dashboard polling (`app/dashboard/page.tsx`) fetches `/api/tourists` + `/api/alerts` + `/api/dashboard/stats` and updates cards, table, and map markers.
5. `components/enhanced-authority-map.tsx` colors markers by SOS/zone type and `components/zone-visualization.tsx` overlays zone polygons.

## 7) Dependency and import graph summary
- **Core dependency clusters**:
  - UI cluster: `app/*` -> `components/*` -> `components/ui/*`.
  - Data/auth cluster: `app/api/*` -> `lib/auth-server.ts` + `lib/database-operations.ts` + `lib/mongodb.ts`.
  - Mapping cluster: `components/globe.tsx`, `components/map-view.tsx`, `components/enhanced-authority-map.tsx`, `components/zone-*.tsx`.
- **Hub modules by inbound imports**: `lib/utils.ts` (44), `components/ui/button.tsx` (19), `contexts/auth-context.tsx` (13), `lib/models.ts` (12).
- **Dead/unreferenced module candidates (static graph)**: `components/authority-login.tsx`, `components/authority-map.tsx`, `components/theme-provider.tsx`, and many unused shadcn wrappers under `components/ui/*` (e.g. `accordion.tsx`, `carousel.tsx`, `form.tsx`).
- **Circular dependency risk**: none detected in static import graph generated from source files.
- **Heavyweight dependencies and usage**:
  - `mapbox-gl`, `globe.gl`, `three`: interactive geospatial visualization (map + 3D globe).
  - `mongodb`: direct DB access in route handlers/scripts.
  - `jsonwebtoken`, `bcryptjs`: JWT auth + password hashing.
  - `socket.io`: server-side websocket manager (currently lightly integrated in client runtime).
  - Large Radix/shadcn surface in `components/ui/*` increases bundle complexity if imported broadly.

## 8) Quality assessment
### Architectural strengths
- Clear separation between API handlers (`app/api`) and persistence helpers (`lib/database-operations.ts`).
- Rich map/geofence domain model (`lib/models.ts`) with zone + alert + location history support.
- Reusable componentized UI structure with consistent shadcn primitives.

### Concrete risks / bugs / smells
- **Auth bypass risk**: authority page and context use hardcoded client-side credentials (`app/authority/page.tsx`, `contexts/authority-context.tsx`) while secure authority signin API exists but is not wired.
- **Protection gap**: middleware not enforcing any route checks (`middleware.ts` matcher empty).
- **Build safety weakened**: `next.config.mjs` ignores lint and TS errors on production build.
- **Schema drift**: multiple files reference inconsistent tourist fields (`password` vs `passwordHash`, `lastKnownLocation` vs root `lat/lng`), plus scripts index fields not consistently used.
- **Overlapping location writers**: location updates are sent from `app/page.tsx`, `components/location-tracker.tsx`, and `components/tourist-panel.tsx`, causing duplicate writes/load.
- **UI/API mismatch**: `components/map-view.tsx` expects zone props like `id`, `safe`, `riskLevel`, `hazards` that are not in `lib/models.ts::Zone`.

### Security and performance concerns (from code)
- **Security**:
  - Hardcoded credentials in client source (`sachin`/`sher`) are exposed.
  - Default JWT secret fallback in `lib/env.ts` can become unsafe if accidentally used outside dev.
  - Extensive console logging of auth/data events may leak operational details.
- **Performance**:
  - High-frequency polling loops (5s/10s) across multiple components can overload API/DB.
  - Large map/globe rendering plus many DOM marker updates on each refresh may impact low-end clients.
  - Unused UI components enlarge maintenance surface and potentially bundle size if accidentally imported.

### Prioritized improvements
- **P0**: Replace hardcoded authority auth with backend token flow and route protection.
  - **Impacted files**: `app/authority/page.tsx`, `contexts/authority-context.tsx`, `app/api/auth/authority/signin/route.ts`, `middleware.ts`.
- **P0**: Re-enable build-time safety checks.
  - **Impacted files**: `next.config.mjs`, optionally CI workflow config (not found in analyzed scope).
- **P1**: Consolidate location update strategy into single source of truth.
  - **Impacted files**: `app/page.tsx`, `components/location-tracker.tsx`, `components/tourist-panel.tsx`, `app/api/location/route.ts`.
- **P1**: Align zone schema contracts across map layers and API/model definitions.
  - **Impacted files**: `lib/models.ts`, `components/map-view.tsx`, `components/zone-visualization.tsx`, `app/api/zones/route.ts`.
- **P2**: Remove/archive unused components and duplicate styles/doc drift cleanup.
  - **Impacted files**: `components/authority-map.tsx`, `components/authority-login.tsx`, unused `components/ui/*`, `styles/globals.css`, `docs/DATABASE.md`.

## 9) Final deliverables
- **Markdown report**: `docs/DEEP_CODEBASE_BREAKDOWN.md` (this file).
- **JSON index**: `docs/codebase-map.json` containing `file`, `module_category`, `exports`, `inbound_imports`, `outbound_imports`, and `tags` for analyzed files.
- **Uncertainty disclosure**: Mobile app implementation stack/source and any scheduler/cron infra are **not found in code** beyond APK binaries and client intervals.
