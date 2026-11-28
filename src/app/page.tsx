import WalletConnection from "@/components/wallet/WalletConnection";
import VoiceRecorder from "@/components/voice/VoiceRecorder";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between gap-12 py-16 px-6 sm:py-32 sm:px-16 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            AbuelaIA
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Asistente de voz con integración Solana.
          </p>
        </div>

        <div className="w-full">
          <WalletConnection />
        </div>

        <div className="w-full">
          <VoiceRecorder />
        </div>
      </main>
    </div>
  );
}