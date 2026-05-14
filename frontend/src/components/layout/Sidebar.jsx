import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useState, useEffect } from 'react';
import api from '../../utils/axios';
import {
  LayoutDashboard, Package, Tags, Warehouse, History, FilePlus,
  FileText, Users, BarChart3, LogOut, Menu, X, ShoppingCart,
  ChevronDown, ChevronRight, AlertTriangle,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const adminMenuItems = [
  { section: 'Main', items: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ]},
  { section: 'Inventory', items: [
    { to: '/products', label: 'Products', icon: Package },
    { to: '/categories', label: 'Categories', icon: Tags },
    { to: '/stock/adjust', label: 'Stock Adjust', icon: Warehouse },
    { to: '/stock/history', label: 'Stock History', icon: History },
  ]},
  { section: 'Billing', items: [
    { to: '/bills/new', label: 'New Bill', icon: FilePlus },
    { to: '/bills', label: 'Bills List', icon: FileText },
  ]},
  { section: 'Customers', items: [
    { to: '/customers', label: 'Customers', icon: Users },
  ]},
  { section: 'Reports', items: [
    { to: '/reports/sales', label: 'Sales Report', icon: BarChart3 },
    { to: '/reports/product-sales', label: 'Product Sales', icon: ShoppingCart },
    { to: '/reports/stock', label: 'Stock Report', icon: Warehouse },
  ]},
];

const staffMenuItems = [
  { section: 'Main', items: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ]},
  { section: 'Billing', items: [
    { to: '/bills/new', label: 'New Bill', icon: FilePlus },
    { to: '/bills', label: 'Bills List', icon: FileText },
  ]},
  { section: 'Customers', items: [
    { to: '/customers', label: 'Customers', icon: Users },
  ]},
];

export default function Sidebar({ collapsed, onToggle }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [openSections, setOpenSections] = useState({});

  const menuItems = user?.role === 'admin' ? adminMenuItems : staffMenuItems;

  useEffect(() => {
    if (user?.role === 'admin') {
      api.get('/dashboard/stats').then(r => setLowStockCount(r.data.lowStockCount + r.data.outOfStock)).catch(() => {});
    }
  }, [user, location.pathname]);

  useEffect(() => {
    const initial = {};
    menuItems.forEach(s => {
      const isActive = s.items.some(i => location.pathname.startsWith(i.to));
      initial[s.section] = isActive;
    });
    setOpenSections(initial);
  }, []);

  const toggleSection = (section) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <aside className={cn(
      'fixed left-0 top-0 z-40 h-screen bg-sidebar text-sidebar-foreground transition-all duration-300 flex flex-col',
      collapsed ? 'w-16' : 'w-60'
    )}>
      <div className="flex items-center justify-between h-16 px-4 border-b border-sidebar-muted">
        {!collapsed && <h1 className="text-lg font-bold tracking-tight">Store<span className="text-blue-400">Pro</span></h1>}
        <button onClick={onToggle} className="p-1.5 rounded-md hover:bg-sidebar-muted transition-colors">
          {collapsed ? <Menu size={20} /> : <X size={20} />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2 scrollbar-thin">
        {menuItems.map(section => (
          <div key={section.section}>
            {!collapsed && (
              <button
                onClick={() => toggleSection(section.section)}
                className="flex items-center justify-between w-full px-4 py-2 text-xs font-semibold uppercase tracking-wider text-sidebar-muted-foreground hover:text-white transition-colors"
              >
                {section.section}
                {openSections[section.section] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            )}
            {(!collapsed ? openSections[section.section] : true) && section.items.map(item => {
              const isActive = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
              const showBadge = item.label === 'Products' && lowStockCount > 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'flex items-center gap-3 px-4 py-2.5 text-sm transition-colors relative',
                    collapsed && 'justify-center px-2',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                      : 'text-sidebar-muted-foreground hover:bg-sidebar-muted hover:text-white'
                  )}
                  title={collapsed ? item.label : ''}
                >
                  <item.icon size={20} />
                  {!collapsed && (
                    <>
                      {item.label}
                      {showBadge && (
                        <span className="ml-auto flex items-center gap-1 bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                          <AlertTriangle size={10} />
                          {lowStockCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-muted p-4">
        {!collapsed && (
          <div className="mb-2 px-2 text-sm">
            <p className="text-sidebar-foreground font-medium truncate">{user?.name}</p>
            <p className="text-sidebar-muted-foreground text-xs capitalize">{user?.role}</p>
          </div>
        )}
        <button
          onClick={logout}
          className={cn(
            'flex items-center gap-3 w-full px-2 py-2 text-sm text-red-300 hover:text-red-200 hover:bg-red-500/10 rounded-md transition-colors',
            collapsed && 'justify-center'
          )}
          title="Logout"
        >
          <LogOut size={20} />
          {!collapsed && 'Logout'}
        </button>
      </div>
    </aside>
  );
}
