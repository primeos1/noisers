import { useLayoutEffect, useMemo } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import Squad from "./pages/Squad";
import TheVale from "./pages/TheVale";
import LeagueRedirect from "./pages/LeagueRedirect";
import Highlights from "./pages/Highlights";
import Executives from "./pages/Executives";
import Awards from "./pages/Awards";
import LiveMatch from "./pages/LiveMatch";
import Performance from "./pages/Performance";
import Login from "./pages/Login";
import PlayerLogin from "./pages/PlayerLogin";
import JoinSquad from "./pages/JoinSquad";
import PortalLayout from "./components/portal/PortalLayout";
import PortalSquad from "./pages/portal/PortalSquad";
import PortalHistory from "./pages/portal/PortalHistory";
import PortalMatch from "./pages/portal/PortalMatch";
import PortalStats from "./pages/portal/PortalStats";
import PortalPlayer from "./pages/portal/PortalPlayer";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./components/admin/AdminLayout";
import AdminHome from "./pages/admin/AdminHome";
import AdminSquad from "./pages/admin/AdminSquad";
import AdminMatches from "./pages/admin/AdminMatches";
import MatchDay from "./pages/admin/MatchDay";
import AdminCards from "./pages/admin/AdminCards";
import AdminReports from "./pages/admin/AdminReports";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminHomeContent from "./pages/admin/AdminHomeContent";
import AdminVale from "./pages/admin/AdminVale";
import AdminHighlights from "./pages/admin/AdminHighlights";
import AdminExecutives from "./pages/admin/AdminExecutives";
import AdminLeague from "./pages/admin/AdminLeague";
import PlayerProfile from "./pages/PlayerProfile";
import Noisers from "./pages/Noisers";
import WrapPage from "./pages/WrapPage";
import AdminAvailability from "./pages/admin/AdminAvailability";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/Privacy";
import Support from "./pages/Support";
import { screenKey } from "./lib/screenKey";
import { useSeo } from "./lib/useSeo";
import { metaForPath } from "./seo";

// New screens open at the top, as in a native app (hash links excepted).
// Opening or closing a Noisers story isn't a new screen — the reader sits
// over the feed — so that keeps its place (see screenKey).
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const screen = screenKey(pathname);
  useLayoutEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, hash]);
  return null;
}

// Title, description and share tags for the current route; pages with
// their own data (a player profile) refine them with useSeo.
function RouteSeo() {
  const { pathname } = useLocation();
  useSeo(useMemo(() => metaForPath(pathname), [pathname]));
  return null;
}

export default function App() {
  return (
    <>
    <ScrollToTop />
    <RouteSeo />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/squad" element={<Squad />} />
      <Route path="/squad/:id" element={<PlayerProfile />} />
      <Route path="/the-vale" element={<TheVale />} />
      <Route path="/league/*" element={<LeagueRedirect />} />
      <Route path="/highlights" element={<Highlights />} />
      <Route path="/executives" element={<Executives />} />
      <Route path="/awards" element={<Awards />} />
      <Route path="/live" element={<LiveMatch />} />
      <Route path="/noisers/:storyId?" element={<Noisers />} />
      <Route path="/performance" element={<Performance />} />
      {/* A player's Wrap, as a shared link — public, no sign-in. */}
      <Route path="/wrap/:id" element={<WrapPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/player-login" element={<PlayerLogin />} />
      <Route path="/join" element={<JoinSquad />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/support" element={<Support />} />

      <Route
        path="/portal"
        element={
          <ProtectedRoute roles={["player", "admin"]} loginPath="/player-login">
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<PortalSquad />} />
        <Route path="history" element={<PortalHistory />} />
        <Route path="matches/:id" element={<PortalMatch />} />
        <Route path="stats" element={<PortalStats />} />
        <Route path="players/:id" element={<PortalPlayer />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={["admin", "analyst"]}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminHome />} />
        <Route path="squad" element={<AdminSquad />} />
        <Route path="matches" element={<AdminMatches />} />
        <Route path="matchday" element={<MatchDay />} />
        <Route path="cards" element={<AdminCards />} />
        <Route path="availability" element={<AdminAvailability />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="home-content" element={<AdminHomeContent />} />
        <Route path="vale" element={<AdminVale />} />
        <Route path="highlights" element={<AdminHighlights />} />
        <Route path="executives" element={<AdminExecutives />} />
        <Route path="league" element={<AdminLeague />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  );
}
