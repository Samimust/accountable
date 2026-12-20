import { NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Organizations from "./pages/Organizations";
import OrganizationDetailPage from "./pages/OrganizationDetail";
import Contacts from "./pages/Contacts";
import ContactDetailPage from "./pages/ContactDetail";
import Deals from "./pages/Deals";
import DealDetailPage from "./pages/DealDetail";
import Pipeline from "./pages/Pipeline";
import { IconContacts, IconDashboard, IconDeals, IconOrgs, IconPipeline } from "./components/Icons";
import { ThemeToggle } from "./components/ThemeToggle";

function Sidebar() {
  return (
    <aside className="nav">
      <div className="brand">
        <div className="dot">A</div>
        <div>
          <span className="name">Accountable</span>
          <span className="tag serif">your business, in focus</span>
        </div>
      </div>
      <NavLink to="/" end>
        <IconDashboard />
        Dashboard
      </NavLink>
      <NavLink to="/organizations">
        <IconOrgs />
        Organizations
      </NavLink>
      <NavLink to="/contacts">
        <IconContacts />
        Contacts
      </NavLink>
      <NavLink to="/deals">
        <IconDeals />
        Deals
      </NavLink>
      <NavLink to="/pipeline">
        <IconPipeline />
        Pipeline
      </NavLink>
      <div className="sp" />
      <ThemeToggle />
      <div className="who">
        <div className="av">SM</div>
        <div>
          <b>Sam Rivera</b>
          <span>Sales</span>
        </div>
      </div>
    </aside>
  );
}

export default function App() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<OrganizationDetailPage />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactDetailPage />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealDetailPage />} />
          <Route path="/pipeline" element={<Pipeline />} />
        </Routes>
      </main>
    </div>
  );
}
