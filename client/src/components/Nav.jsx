import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Today', icon: '✓', end: true },
  { to: '/add', label: 'Add', icon: '+' },
  { to: '/manage', label: 'Manage', icon: '☰' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function Nav() {
  return (
    <nav className="nav">
      <div className="nav-brand">Pills</div>
      <ul className="nav-links">
        {links.map(({ to, label, icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
