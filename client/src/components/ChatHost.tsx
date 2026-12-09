import {
  lazy,
  Suspense,
  useEffect,
  useState,
  useRef,
  Component,
  type ReactNode,
} from "react";
const Chat = lazy(() => import("./AssistChat"));
class ChatFallback extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">
        <a href="/faq">FAQ</a> ·{" "}
        <a href="mailto:info@assist.ge">info@assist.ge</a>
      </p>
    ) : (
      this.props.children
    );
  }
}
export default function ChatHost() {
  const [request, setRequest] = useState(0),
    opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const open = () => {
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setRequest((n) => n + 1);
    };
    window.addEventListener("assist-chat-open", open);
    return () => window.removeEventListener("assist-chat-open", open);
  }, []);
  return request > 0 ? (
    <ChatFallback>
      <Suspense fallback={<p role="status">იტვირთება… / Loading…</p>}>
        <Chat openRequest={request} opener={opener.current} />
      </Suspense>
    </ChatFallback>
  ) : null;
}
