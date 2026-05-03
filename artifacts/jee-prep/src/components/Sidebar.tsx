import { Link, useLocation } from "wouter";
import { useAppContext } from "@/context/AppContext";
import { motion } from "framer-motion";
import { Home, Calendar, Music, FileText, LogOut, Moon, Sun, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function Sidebar() {
  const [location] = useLocation();
  const { logout, theme, toggleTheme } = useAppContext();
  const [collapsed, setCollapsed] = useState(false);

  const links = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/calendar", label: "Calendar", icon: Calendar },
    { href: "/music", label: "Focus Music", icon: Music },
    { href: "/pdf", label: "PDF Viewer", icon: FileText },
  ];

  return (
    <motion.aside 
      animate={{ width: collapsed ? 80 : 260 }}
      className="hidden md:flex flex-col h-screen bg-sidebar border-r border-white/5 backdrop-blur-xl relative z-40 transition-all duration-300"
    >
      <div className="p-4 flex items-center justify-between h-20 border-b border-white/5">
        {!collapsed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-bold text-xl text-primary flex items-center gap-2">
            <div className="h-8 w-8 rounded bg-primary/20 flex items-center justify-center">
              <span className="text-primary text-sm font-black">OM</span>
            </div>
            JEE '28
          </motion.div>
        )}
        <Button variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} className="ml-auto text-muted-foreground hover:text-white">
          {collapsed ? <ChevronRight /> : <ChevronLeft />}
        </Button>
      </div>

      <nav className="flex-1 py-6 px-3 space-y-2">
        {links.map((link) => {
          const active = location === link.href;
          return (
            <Link key={link.href} href={link.href}>
              <div className={cn(
                "flex items-center gap-3 px-3 py-3 rounded-xl transition-all cursor-pointer group relative",
                active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-white/5 hover:text-white"
              )}>
                <link.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="font-medium">{link.label}</span>}
                {active && (
                  <motion.div 
                    layoutId="sidebar-active" 
                    className="absolute left-0 w-1 h-8 bg-primary rounded-r-full"
                  />
                )}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/5 space-y-2">
        <Button 
          variant="ghost" 
          className={cn("w-full justify-start gap-3", collapsed && "justify-center px-0")} 
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          {!collapsed && <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>}
        </Button>
        <Button 
          variant="ghost" 
          className={cn("w-full justify-start gap-3 text-destructive hover:bg-destructive/10 hover:text-destructive", collapsed && "justify-center px-0")} 
          onClick={logout}
        >
          <LogOut className="h-5 w-5" />
          {!collapsed && <span>Logout</span>}
        </Button>
      </div>
    </motion.aside>
  );
}