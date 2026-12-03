import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { chatApi, type ChatHistoryItem } from '../services/api';
import { CATEGORY_LABELS, type Place } from '../types';
import { useUserLocation } from '../hooks/useUserLocation';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  places?: Place[];
}

const QUICK_PROMPTS = [
  'Cà phê yên tĩnh ở Cầu Giấy dưới 60k',
  'Hẹn hò quanh Hồ Tây ăn tối chill chill',
  'Quán ăn hoặc cà phê gần chỗ mình',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Chào bạn! Hôm nay muốn "Gặp tý không?" ở đâu tại Hà Nội? Cứ nhắn nhu cầu (khu vực, mức giá, gu quán), mình sẽ tìm đúng quán thật trong hệ thống cho bạn!',
};

function formatPriceRange(min?: number | null, max?: number | null) {
  if (!min && !max) return null;
  const toK = (val: number) => `${Math.round(val / 1000)}k`;
  if (min && max) return `${toK(min)} – ${toK(max)}`;
  if (max) return `Dưới ${toK(max)}`;
  return `Từ ${toK(min!)}`;
}

export function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const { coords } = useUserLocation();

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, loading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
    };

    const history: ChatHistoryItem[] = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await chatApi.send({
        message: text,
        history,
        userLat: coords?.lat,
        userLng: coords?.lng,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          places: res.places,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Xin lỗi, hiện không kết nối được tới trợ lý AI. Bạn thử lại sau vài giây nhé!',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      {open && (
        <div className="mb-3 flex h-[520px] max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:w-[390px] dark:border-stone-800 dark:bg-stone-900">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">
                  Trợ lý Gặp tý không?
                </h3>
                <p className="text-[11px] text-amber-100">
                  Gợi ý quán thật từ dữ liệu Hà Nội
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng hộp chat"
              className="rounded-lg p-1 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-3.5 dark:bg-stone-950">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-amber-600 text-white'
                      : 'rounded-bl-sm border border-stone-200 bg-white text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.places && msg.places.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {msg.places.map((place) => {
                      const price = formatPriceRange(
                        place.priceMin,
                        place.priceMax
                      );
                      return (
                        <Link
                          key={place.id}
                          to={`/places/${place.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex gap-2.5 rounded-xl border border-stone-200 bg-white p-2 transition hover:border-amber-500 hover:shadow-xs dark:border-stone-800 dark:bg-stone-900 dark:hover:border-amber-500"
                        >
                          <img
                            src={
                              place.images?.[0] ||
                              'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=300&q=60'
                            }
                            alt={place.name}
                            className="h-16 w-16 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1">
                              <h4 className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                                {place.name}
                              </h4>
                              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                <Star className="h-3 w-3 fill-current" />
                                {place.avgRating > 0
                                  ? place.avgRating.toFixed(1)
                                  : 'Mới'}
                              </span>
                            </div>

                            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-stone-500 dark:text-stone-400">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {place.district}
                              {place.distanceKm != null && (
                                <span className="font-medium text-blue-600 dark:text-blue-400">
                                  ·{' '}
                                  {place.distanceKm < 1
                                    ? `~${Math.round(place.distanceKm * 1000)}m`
                                    : `~${place.distanceKm.toFixed(1)}km`}
                                </span>
                              )}
                            </p>

                            <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                              <span className="rounded bg-stone-100 px-1.5 py-0.5 font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                {CATEGORY_LABELS[place.category]}
                              </span>
                              {price && (
                                <span className="font-medium text-amber-700 dark:text-amber-300">
                                  {price}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-left text-xs font-medium text-amber-800 transition hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/70"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
                  Đang tìm quán hợp gu cho bạn...
                </div>
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhắn nhu cầu đi chơi của bạn..."
              className="flex-1 rounded-xl bg-stone-100 px-3 py-2 text-sm outline-none placeholder:text-stone-400 dark:bg-stone-800 dark:text-stone-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Gửi tin nhắn"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="ml-auto flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:scale-105 hover:shadow-xl active:scale-95"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">Gặp tý không?</span>
      </button>
    </div>
  );
}
