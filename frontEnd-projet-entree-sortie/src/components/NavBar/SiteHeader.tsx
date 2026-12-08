

import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { NotificationButton } from "./Notification"
import { AnimatedThemeToggler } from "../ui/animated-theme-toggler";


const DarkMode = () =>
{
  return (<AnimatedThemeToggler/>);
}
export function SiteHeader({titrePage, description}: {titrePage: string, description: string}) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-[#f4bfd9]/30 bg-[#102a4a] text-white shadow-sm">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1 text-white hover:bg-white/10 hover:text-white" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 bg-white/30"
        />
        <div className="">
        <h1 className="font-medium text-white">{ titrePage } </h1>
        <h2 className="hidden lg:block text-sm text-slate-200">{ description}</h2>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DarkMode />
          <NotificationButton />
        </div>
      </div>
    </header>
  )
}
