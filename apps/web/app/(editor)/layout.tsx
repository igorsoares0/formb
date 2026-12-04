import { ToastProvider } from "@/components/ui/toast";

/** The editor is full-screen: its own toolbar replaces the app header (as in the design). */
export default function EditorLayout({ children }: LayoutProps<"/">) {
  return <ToastProvider>{children}</ToastProvider>;
}
