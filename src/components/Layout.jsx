import Snowfall from "./Snowfall";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import SponsorBanner from "./SponsorBanner";
import Ornament from "./Ornament";

// Общая «обёртка»: меню сверху и футер снизу. На странице игры футера нет: она занимает ровно один экран.
function Layout() {
  const { pathname } = useLocation();

  return (
    <>
      <Ornament />
      <Snowfall />
      <Navbar />

      <div className="page" key={pathname}>
        <Outlet />
      </div>

      {/* Реклама партнёра на всех страницах. На главной она стоит внутри страницы. */}
      {pathname !== "/" && pathname !== "/admin" && pathname !== "/game" && <SponsorBanner compact />}

      {pathname !== "/game" && <Footer />}
    </>
  );
}

export default Layout;
