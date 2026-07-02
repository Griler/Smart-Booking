import ChatWindow from "@/components/ChatWindow";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 dark:bg-black p-4 sm:p-8">
      <div className="w-full flex-1 flex max-h-[85vh]">
        <ChatWindow />
      </div>
    </div>
  );
}
