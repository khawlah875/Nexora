import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import feltTableUrl from '../assets/images/emerald_felt_table_1798292355799.jpg';
import {
  ROUNDS_TO_WIN_MATCH,
  SUIT_IS_RED,
  SUIT_LABEL,
  SUIT_SYMBOL,
  TRICKS_PER_ROUND,
  TrickAudio,
  cardLabel,
  chooseBestCard,
  dealRound,
  getLegalCards,
  loadPersistedStats,
  rankLabel,
  resolveTrickWinner,
  savePersistedStats,
  scoreRound,
  type CardSuit,
  type CompletedTrickRecord,
  type PlayingCard,
  type RoundSummaryRecord,
  type TrickActor,
  type TrickDifficulty,
  type TrickGamePhase,
  type TrickHint,
  type TrickPersistedStats,
} from '../game/emeraldTrickEngine';

interface EmeraldTrickPageProps {
  onExit: () => void;
}

const DIFFICULTY_OPTIONS: Array<{ id: TrickDifficulty; label: string; detail: string }> = [
  { id: 'relaxed', label: 'Relaxed', detail: 'Casual play' },
  { id: 'tactical', label: 'Tactical', detail: 'Smart leads' },
  { id: 'master', label: 'Master', detail: 'Card counter' },
];

const SUIT_ICON_CLASS = (suit: CardSuit) =>
  SUIT_IS_RED[suit] ? 'text-[#C81E1E]' : 'text-[#111827]';

function CardFace({
  card,
  isTrump,
  size = 'hand',
  highlight,
}: {
  card: PlayingCard;
  isTrump?: boolean;
  size?: 'hand' | 'table' | 'trump';
  highlight?: 'winner' | 'hint' | 'none';
}) {
  const red = SUIT_IS_RED[card.suit];
  const suitChar = SUIT_SYMBOL[card.suit];
  const rank = rankLabel(card.rank);
  const dimClasses =
    size === 'table'
      ? 'w-[96px] h-[138px] sm:w-[114px] sm:h-[164px]'
      : size === 'trump'
        ? 'w-[68px] h-[98px] sm:w-[76px] sm:h-[110px]'
        : 'w-[58px] h-[88px] sm:w-[76px] sm:h-[112px] lg:w-[86px] lg:h-[126px]';

  const ringClass =
    highlight === 'winner'
      ? 'ring-2 ring-[#F59E0B] shadow-[0_10px_28px_rgba(245,158,11,0.45)]'
      : highlight === 'hint'
        ? 'ring-2 ring-[#F59E0B] shadow-[0_8px_24px_rgba(245,158,11,0.4)]'
        : 'shadow-[0_6px_18px_rgba(0,0,0,0.34)]';

  return (
    <div
      className={`relative rounded-[10px] bg-[#FFFDF9] border ${
        isTrump ? 'border-[#D97706]' : 'border-[#D7D2C8]'
      } ${dimClasses} ${ringClass} flex flex-col justify-between p-1.5 sm:p-2 select-none`}
      aria-label={`${rank} of ${SUIT_LABEL[card.suit]}${isTrump ? ' (trump suit)' : ''}`}
    >
      {/* Top-left rank & suit */}
      <div
        className={`flex items-start justify-between leading-none ${
          red ? 'text-[#C81E1E]' : 'text-[#0F172A]'
        }`}
      >
        <div className="flex flex-col items-center">
          <span
            className={`${
              size === 'table'
                ? 'text-[18px] sm:text-[21px]'
                : size === 'trump'
                  ? 'text-[13px] sm:text-[15px]'
                  : 'text-[14px] sm:text-[17px]'
            } font-extrabold tracking-tight tabular-nums`}
          >
            {rank}
          </span>
          <span
            className={`${
              size === 'table' ? 'text-[13px] sm:text-[15px]' : 'text-[11px] sm:text-[13px]'
            } mt-0.5`}
          >
            {suitChar}
          </span>
        </div>
        {isTrump && (
          <span
            className="text-[10px] font-bold text-[#B45309] leading-none"
            title="Trump suit"
          >
            ★
          </span>
        )}
      </div>

      {/* Center pip emblem */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
          red ? 'text-[#C81E1E]' : 'text-[#0F172A]'
        }`}
      >
        <span
          className={`${
            size === 'table'
              ? 'text-[38px] sm:text-[46px]'
              : size === 'trump'
                ? 'text-[24px] sm:text-[28px]'
                : 'text-[26px] sm:text-[32px]'
          } leading-none opacity-90`}
        >
          {suitChar}
        </span>
      </div>

      {/* Bottom-right inverted rank */}
      <div
        className={`self-end flex flex-col items-center leading-none rotate-180 ${
          red ? 'text-[#C81E1E]' : 'text-[#0F172A]'
        }`}
      >
        <span
          className={`${
            size === 'table'
              ? 'text-[14px] sm:text-[16px]'
              : 'text-[11px] sm:text-[13px]'
          } font-extrabold tracking-tight tabular-nums`}
        >
          {rank}
        </span>
      </div>
    </div>
  );
}

function CardBack({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`${
        compact
          ? 'w-[34px] h-[52px] sm:w-[44px] sm:h-[66px]'
          : 'w-[42px] h-[64px] sm:w-[54px] sm:h-[80px]'
      } rounded-[8px] bg-[#1E3A5F] border border-[#E2D9C5]/75 p-[3px] shadow-[0_4px_12px_rgba(0,0,0,0.32)]`}
      aria-hidden="true"
    >
      <div className="w-full h-full rounded-[5px] border border-[#93C5FD]/40 bg-[repeating-linear-gradient(45deg,#1E3A5F_0px,#1E3A5F_5px,#274B78_5px,#274B78_10px)]" />
    </div>
  );
}

export function EmeraldTrickPage({ onExit }: EmeraldTrickPageProps) {
  const audioRef = useRef<TrickAudio | null>(null);
  const timersRef = useRef<number[]>([]);
  const pendingFinalizeRef = useRef<(() => void) | null>(null);

  const [phase, setPhase] = useState<TrickGamePhase>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<TrickDifficulty>('tactical');
  const [muted, setMuted] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const [stats, setStats] = useState<TrickPersistedStats>(() => loadPersistedStats());
  const [roundNumber, setRoundNumber] = useState(1);
  const [playerRoundsWon, setPlayerRoundsWon] = useState(0);
  const [botRoundsWon, setBotRoundsWon] = useState(0);
  const [playerMatchScore, setPlayerMatchScore] = useState(0);
  const [botMatchScore, setBotMatchScore] = useState(0);

  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [botHand, setBotHand] = useState<PlayingCard[]>([]);
  const [trumpCard, setTrumpCard] = useState<PlayingCard | null>(null);
  const [stubCount, setStubCount] = useState(0);
  const [playedCards, setPlayedCards] = useState<PlayingCard[]>([]);

  const [leadActor, setLeadActor] = useState<TrickActor>('player');
  const [currentTurn, setCurrentTurn] = useState<TrickActor>('player');
  const [tableLeadCard, setTableLeadCard] = useState<PlayingCard | null>(null);
  const [tableFollowCard, setTableFollowCard] = useState<PlayingCard | null>(null);
  const [resolvingTrick, setResolvingTrick] = useState(false);
  const [lastTrickWinner, setLastTrickWinner] = useState<TrickActor | null>(null);

  const [playerTricks, setPlayerTricks] = useState(0);
  const [botTricks, setBotTricks] = useState(0);
  const [trickHistory, setTrickHistory] = useState<CompletedTrickRecord[]>([]);
  const [roundSummary, setRoundSummary] = useState<RoundSummaryRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState('Your lead — choose any card.');
  const [hint, setHint] = useState<TrickHint | null>(null);
  const [invalidCardId, setInvalidCardId] = useState<string | null>(null);
  const [pendingBotAction, setPendingBotAction] = useState<boolean>(false);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    audioRef.current = new TrickAudio();
    return () => {
      clearTimers();
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [clearTimers]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const startNewRound = useCallback(
    (nextRoundNum: number, starter: TrickActor) => {
      clearTimers();
      pendingFinalizeRef.current = null;
      const dealt = dealRound(TRICKS_PER_ROUND);
      setRoundNumber(nextRoundNum);
      setPlayerHand(dealt.playerHand);
      setBotHand(dealt.botHand);
      setTrumpCard(dealt.trumpCard);
      setStubCount(dealt.stubCount);
      setPlayedCards([]);
      setLeadActor(starter);
      setCurrentTurn(starter);
      setTableLeadCard(null);
      setTableFollowCard(null);
      setResolvingTrick(false);
      setLastTrickWinner(null);
      setPlayerTricks(0);
      setBotTricks(0);
      setTrickHistory([]);
      setRoundSummary(null);
      setHint(null);
      setInvalidCardId(null);
      setPendingBotAction(starter === 'bot');
      setStatusMessage(
        starter === 'player'
          ? `Round ${nextRoundNum} — your lead. Trump is ${SUIT_LABEL[dealt.trumpCard.suit]} ${SUIT_SYMBOL[dealt.trumpCard.suit]}.`
          : `Round ${nextRoundNum} — opponent leads first. Trump is ${SUIT_LABEL[dealt.trumpCard.suit]} ${SUIT_SYMBOL[dealt.trumpCard.suit]}.`
      );
      setPhase('PLAYING');
      audioRef.current?.deal();
    },
    [clearTimers]
  );

  const startNewMatch = useCallback(
    (chosenDifficulty?: TrickDifficulty) => {
      if (chosenDifficulty) setDifficulty(chosenDifficulty);
      clearTimers();
      setPlayerRoundsWon(0);
      setBotRoundsWon(0);
      setPlayerMatchScore(0);
      setBotMatchScore(0);
      startNewRound(1, 'player');
    },
    [clearTimers, startNewRound]
  );

  const returnToTitle = useCallback(() => {
    clearTimers();
    pendingFinalizeRef.current = null;
    setResolvingTrick(false);
    setPendingBotAction(false);
    setHint(null);
    setPhase('TITLE_MENU');
  }, [clearTimers]);

  const legalPlayerIds = useMemo(() => {
    if (phase !== 'PLAYING' || currentTurn !== 'player' || resolvingTrick) {
      return new Set<string>();
    }
    const lead = leadActor === 'bot' ? tableLeadCard : null;
    return new Set(getLegalCards(playerHand, lead).map((c) => c.id));
  }, [phase, currentTurn, resolvingTrick, leadActor, tableLeadCard, playerHand]);

  const finalizeTrick = useCallback(
    (
      trickLeadActor: TrickActor,
      lead: PlayingCard,
      follow: PlayingCard,
      trumpSuit: CardSuit,
      nextPlayerTricks: number,
      nextBotTricks: number,
      nextTrickCount: number
    ) => {
      const outcome = resolveTrickWinner(trickLeadActor, lead, follow, trumpSuit);
      setLastTrickWinner(outcome.winner);
      setResolvingTrick(true);

      const updatedPlayerTricks =
        outcome.winner === 'player' ? nextPlayerTricks + 1 : nextPlayerTricks;
      const updatedBotTricks =
        outcome.winner === 'bot' ? nextBotTricks + 1 : nextBotTricks;

      setStatusMessage(
        outcome.winner === 'player'
          ? outcome.usedTrump
            ? `You trumped and won the trick with ${cardLabel(trickLeadActor === 'player' ? lead : follow)}.`
            : `You won the trick.`
          : outcome.usedTrump
            ? `Opponent trumped and took the trick.`
            : `Opponent won the trick.`
      );

      if (outcome.winner === 'player') {
        audioRef.current?.trickWin();
      } else {
        audioRef.current?.trickLose();
      }

      const completeTrick = () => {
        pendingFinalizeRef.current = null;
        setPlayerTricks(updatedPlayerTricks);
        setBotTricks(updatedBotTricks);
        setTrickHistory((prev) => [
          ...prev,
          {
            trickNumber: nextTrickCount,
            leadActor: trickLeadActor,
            leadCard: lead,
            followCard: follow,
            winner: outcome.winner,
            usedTrump: outcome.usedTrump,
          },
        ]);
        setPlayedCards((prev) => [...prev, lead, follow]);
        setTableLeadCard(null);
        setTableFollowCard(null);
        setLastTrickWinner(null);
        setResolvingTrick(false);
        setHint(null);

        if (nextTrickCount >= TRICKS_PER_ROUND) {
          const summary = scoreRound(
            updatedPlayerTricks,
            updatedBotTricks,
            roundNumber,
            trumpSuit
          );
          const nextPRounds =
            summary.winner === 'player' ? playerRoundsWon + 1 : playerRoundsWon;
          const nextBRounds =
            summary.winner === 'bot' ? botRoundsWon + 1 : botRoundsWon;
          const nextPScore = playerMatchScore + summary.playerPointsEarned;
          const nextBScore = botMatchScore + summary.botPointsEarned;

          setPlayerRoundsWon(nextPRounds);
          setBotRoundsWon(nextBRounds);
          setPlayerMatchScore(nextPScore);
          setBotMatchScore(nextBScore);
          setRoundSummary(summary);

          if (summary.winner === 'player') {
            audioRef.current?.roundVictory();
          } else {
            audioRef.current?.roundDefeat();
          }

          if (nextPRounds >= ROUNDS_TO_WIN_MATCH || nextBRounds >= ROUNDS_TO_WIN_MATCH) {
            const matchWon = nextPRounds >= ROUNDS_TO_WIN_MATCH;
            setStats((prev) => {
              const updated: TrickPersistedStats = {
                bestScore: Math.max(prev.bestScore, nextPScore),
                matchesWon: prev.matchesWon + (matchWon ? 1 : 0),
                matchesPlayed: prev.matchesPlayed + 1,
              };
              savePersistedStats(updated);
              return updated;
            });
            setPhase('GAME_OVER');
          } else {
            setPhase('ROUND_SUMMARY');
          }
          return;
        }

        setLeadActor(outcome.winner);
        setCurrentTurn(outcome.winner);
        setPendingBotAction(outcome.winner === 'bot');
        setStatusMessage(
          outcome.winner === 'player'
            ? 'Your lead — play any card.'
            : 'Opponent leads the next trick.'
        );
      };

      pendingFinalizeRef.current = completeTrick;
      schedule(completeTrick, 900);
    },
    [botMatchScore, botRoundsWon, playerMatchScore, playerRoundsWon, roundNumber, schedule]
  );

  // Trigger bot turn automatically with a realistic delay
  useEffect(() => {
    if (
      phase !== 'PLAYING' ||
      currentTurn !== 'bot' ||
      resolvingTrick ||
      !pendingBotAction ||
      !trumpCard ||
      botHand.length === 0
    ) {
      return;
    }

    setPendingBotAction(false);
    const delay = leadActor === 'bot' ? 700 : 620;

    schedule(() => {
      const lead = leadActor === 'player' ? tableLeadCard : null;
      const decision = chooseBestCard(
        botHand,
        lead,
        trumpCard.suit,
        difficulty,
        playedCards
      );
      const chosen =
        botHand.find((c) => c.id === decision.cardId) ??
        getLegalCards(botHand, lead)[0];
      if (!chosen) return;

      setBotHand((prev) => prev.filter((c) => c.id !== chosen.id));
      audioRef.current?.playCard();

      if (leadActor === 'bot') {
        setTableLeadCard(chosen);
        setCurrentTurn('player');
        const playerHasSuit = playerHand.some((c) => c.suit === chosen.suit);
        setStatusMessage(
          playerHasSuit
            ? `Opponent led ${cardLabel(chosen)} — you must follow ${SUIT_LABEL[chosen.suit]}.`
            : `Opponent led ${cardLabel(chosen)} — no ${SUIT_LABEL[chosen.suit]}, play any card or trump.`
        );
      } else if (tableLeadCard) {
        setTableFollowCard(chosen);
        finalizeTrick(
          'player',
          tableLeadCard,
          chosen,
          trumpCard.suit,
          playerTricks,
          botTricks,
          trickHistory.length + 1
        );
      }
    }, delay);
  }, [
    phase,
    currentTurn,
    resolvingTrick,
    pendingBotAction,
    trumpCard,
    botHand,
    playerHand,
    leadActor,
    tableLeadCard,
    difficulty,
    playedCards,
    playerTricks,
    botTricks,
    trickHistory.length,
    schedule,
    finalizeTrick,
  ]);

  // If paused and resumed while it's the bot's turn or mid-resolution, resume cleanly
  const togglePause = useCallback(() => {
    if (phase === 'PLAYING') {
      clearTimers();
      setPhase('PAUSED');
    } else if (phase === 'PAUSED') {
      setPhase('PLAYING');
      if (pendingFinalizeRef.current) {
        const fn = pendingFinalizeRef.current;
        schedule(fn, 350);
      } else if (currentTurn === 'bot' && !resolvingTrick) {
        setPendingBotAction(true);
      }
    }
  }, [phase, clearTimers, currentTurn, resolvingTrick, schedule]);

  const handlePlayPlayerCard = useCallback(
    (card: PlayingCard) => {
      if (phase !== 'PLAYING' || currentTurn !== 'player' || resolvingTrick || !trumpCard) {
        return;
      }

      if (!legalPlayerIds.has(card.id)) {
        audioRef.current?.invalid();
        setInvalidCardId(card.id);
        const requiredSuit = tableLeadCard ? SUIT_LABEL[tableLeadCard.suit] : '';
        setStatusMessage(`Follow suit — play a ${requiredSuit} card.`);
        schedule(() => setInvalidCardId(null), 260);
        return;
      }

      setHint(null);
      setPlayerHand((prev) => prev.filter((c) => c.id !== card.id));
      audioRef.current?.playCard();

      if (leadActor === 'player') {
        setTableLeadCard(card);
        setCurrentTurn('bot');
        setPendingBotAction(true);
        setStatusMessage(`You led ${cardLabel(card)} — opponent is responding.`);
      } else if (tableLeadCard) {
        setTableFollowCard(card);
        finalizeTrick(
          'bot',
          tableLeadCard,
          card,
          trumpCard.suit,
          playerTricks,
          botTricks,
          trickHistory.length + 1
        );
      }
    },
    [
      phase,
      currentTurn,
      resolvingTrick,
      trumpCard,
      legalPlayerIds,
      tableLeadCard,
      leadActor,
      playerTricks,
      botTricks,
      trickHistory.length,
      schedule,
      finalizeTrick,
    ]
  );

  const handleRequestHint = useCallback(() => {
    if (phase !== 'PLAYING' || currentTurn !== 'player' || resolvingTrick || !trumpCard) {
      return;
    }
    const lead = leadActor === 'bot' ? tableLeadCard : null;
    const suggestion = chooseBestCard(
      playerHand,
      lead,
      trumpCard.suit,
      'master',
      playedCards
    );
    setHint(suggestion);
    setStatusMessage(suggestion.reason);
    audioRef.current?.hint();
  }, [phase, currentTurn, resolvingTrick, trumpCard, leadActor, tableLeadCard, playerHand, playedCards]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();

      if (phase === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewMatch();
        }
        return;
      }

      if (key === 'm') {
        toggleMute();
        return;
      }

      if (phase === 'ROUND_SUMMARY') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const nextStarter: TrickActor = roundSummary?.winner === 'bot' ? 'bot' : 'player';
          startNewRound(roundNumber + 1, nextStarter);
        }
        return;
      }

      if (phase === 'PLAYING' || phase === 'PAUSED') {
        if (key === 'p' || e.key === 'Escape') {
          e.preventDefault();
          togglePause();
          return;
        }
      }

      if (phase === 'PLAYING') {
        if (key === 'h') {
          e.preventDefault();
          handleRequestHint();
          return;
        }
        const digit = Number(e.key);
        if (Number.isInteger(digit) && digit >= 1 && digit <= 9) {
          const card = playerHand[digit - 1];
          if (card) {
            e.preventDefault();
            handlePlayPlayerCard(card);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    playerHand,
    roundNumber,
    roundSummary,
    startNewMatch,
    startNewRound,
    toggleMute,
    togglePause,
    handleRequestHint,
    handlePlayPlayerCard,
  ]);

  const playerSlotCard = leadActor === 'player' ? tableLeadCard : tableFollowCard;
  const botSlotCard = leadActor === 'bot' ? tableLeadCard : tableFollowCard;
  const trumpSuit = trumpCard?.suit ?? 'spades';
  const matchWon = playerRoundsWon >= ROUNDS_TO_WIN_MATCH;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#0F5132] text-[#F8FAFC] select-none">
      {/* Felt table backdrop with mahogany fallback */}
      <div className="absolute inset-0">
        {!backdropFailed && (
          <img
            src={feltTableUrl}
            alt="Emerald green baize card table with dark mahogany trim"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: backdropFailed
              ? 'radial-gradient(circle at 58% 46%, #146C43 0%, #0F5132 58%, #092E1C 100%)'
              : 'radial-gradient(circle at 55% 48%, rgba(15,81,50,0.08) 0%, rgba(5,32,19,0.44) 100%)',
          }}
        />
      </div>

      {/* TITLE_MENU Overlay — calm left negative space for bespoke SVG lockup */}
      {phase === 'TITLE_MENU' && (
        <div
          className="relative z-20 flex flex-col justify-between h-full p-5 sm:p-8 lg:p-12"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,28,17,0.92) 0%, rgba(6,28,17,0.78) 38%, rgba(6,28,17,0.18) 64%, rgba(6,28,17,0) 82%)',
          }}
        >
          {/* Minimal top bar */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#0A2F1D] border border-[#2C6B49] text-[13px] font-medium text-[#E7EFEA] hover:bg-[#104129] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to NEXORA</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#0A2F1D] border border-[#2C6B49] text-[#E7EFEA] hover:bg-[#104129] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Center row: Left lockup + Right decorative fanned cards preview */}
          <div className="flex items-center justify-between gap-8 my-auto py-4">
            <div className="max-w-[460px] space-y-6">
              <div className="space-y-3">
                {/* Bespoke inline SVG Title Lockup */}
                <svg
                  viewBox="0 0 430 132"
                  className="w-full max-w-[400px] h-auto"
                  role="img"
                  aria-label="Emerald Trick"
                >
                  {/* Playing card crest */}
                  <g transform="translate(8, 10) rotate(-8 22 30)">
                    <rect
                      x="0"
                      y="0"
                      width="40"
                      height="56"
                      rx="5"
                      fill="#FFFDF9"
                      stroke="#D4AF37"
                      strokeWidth="1.5"
                    />
                    <text
                      x="20"
                      y="36"
                      textAnchor="middle"
                      fill="#C81E1E"
                      fontFamily="Georgia, serif"
                      fontSize="24"
                      fontWeight="700"
                    >
                      ♥
                    </text>
                  </g>
                  <g transform="translate(30, 8) rotate(7 22 30)">
                    <rect
                      x="0"
                      y="0"
                      width="40"
                      height="56"
                      rx="5"
                      fill="#FFFDF9"
                      stroke="#D4AF37"
                      strokeWidth="1.5"
                    />
                    <text
                      x="20"
                      y="36"
                      textAnchor="middle"
                      fill="#0F172A"
                      fontFamily="Georgia, serif"
                      fontSize="24"
                      fontWeight="700"
                    >
                      ♠
                    </text>
                  </g>
                  <text
                    x="92"
                    y="38"
                    fill="#F59E0B"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    fontSize="12"
                    fontWeight="700"
                    letterSpacing="4"
                  >
                    CLASSIC TRICK-TAKING
                  </text>
                  <line x1="92" y1="47" x2="275" y2="47" stroke="#D4AF37" strokeWidth="1.2" opacity="0.7" />
                  <text
                    x="8"
                    y="98"
                    fill="#FFFDF9"
                    fontFamily="Georgia, serif"
                    fontSize="44"
                    fontWeight="700"
                    letterSpacing="1"
                  >
                    Emerald
                  </text>
                  <text
                    x="220"
                    y="98"
                    fill="#F59E0B"
                    fontFamily="Georgia, serif"
                    fontSize="44"
                    fontWeight="700"
                    letterSpacing="1"
                  >
                    Trick
                  </text>
                  <text
                    x="10"
                    y="122"
                    fill="#B7D7C5"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    fontSize="13.5"
                    fontWeight="500"
                    letterSpacing="0.3"
                  >
                    Follow suit, manage your trumps, first to 3 rounds wins.
                  </text>
                </svg>
              </div>

              {/* Difficulty selector */}
              <div className="space-y-2">
                <div className="text-[12px] font-medium text-[#B7D7C5]">Opponent Skill</div>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDifficulty(opt.id)}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0A1F14]'
                            : 'bg-[#0A2F1D] border-[#2C6B49] text-[#E7EFEA] hover:bg-[#104129]'
                        }`}
                      >
                        <div className="text-[13px] font-bold leading-tight whitespace-nowrap">
                          {opt.label}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 whitespace-nowrap ${
                            active ? 'text-[#2B1F06]' : 'text-[#A6C4B3]'
                          }`}
                        >
                          {opt.detail}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary CTA + persisted record */}
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-lg bg-[#FFFDF9] hover:bg-[#FEF3C7] text-[#0A2F1D] text-[15px] font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Game</span>
                </button>

                {stats.matchesPlayed > 0 && (
                  <div className="flex items-center gap-2 text-[13px] text-[#DCEADF] tabular-nums">
                    <Trophy className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span>Best {stats.bestScore}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span>
                      {stats.matchesWon}/{stats.matchesPlayed} won
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right-side showcase card fan on felt */}
            <div className="hidden lg:flex items-center justify-center pr-8 pointer-events-none">
              <div className="relative w-[340px] h-[220px]">
                <div className="absolute left-6 top-8 -rotate-18">
                  <CardFace card={{ id: 'demo-d', suit: 'diamonds', rank: 12 }} size="table" />
                </div>
                <div className="absolute left-24 top-3 -rotate-6">
                  <CardFace card={{ id: 'demo-h', suit: 'hearts', rank: 14 }} size="table" isTrump />
                </div>
                <div className="absolute left-44 top-4 rotate-7">
                  <CardFace card={{ id: 'demo-c', suit: 'clubs', rank: 13 }} size="table" />
                </div>
                <div className="absolute left-60 top-12 rotate-19">
                  <CardFace card={{ id: 'demo-s', suit: 'spades', rank: 11 }} size="table" />
                </div>
              </div>
            </div>
          </div>

          {/* Flat control-hint line */}
          <div className="text-[12px] font-medium text-[#B7D7C5]">
            Click card or press 1–9 to play · H Hint · M Mute · P / Esc Pause
          </div>
        </div>
      )}

      {/* ACTIVE GAME TABLE */}
      {phase !== 'TITLE_MENU' && (
        <div className="relative z-10 flex flex-col justify-between h-full p-3 sm:p-5 lg:p-6">
          {/* Top Perimeter Bar */}
          <header className="flex items-center justify-between gap-3">
            {/* Score & Round Summary (unboxed clean tabular metadata) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 rounded-lg bg-[#082B1A]/90 border border-[#2C6B49] tabular-nums text-[12.5px] sm:text-[13.5px]">
              <span className="font-bold text-[#F59E0B]">Round {roundNumber}</span>
              <span aria-hidden="true" className="text-[#5C8B71]">·</span>
              <span className="text-[#F8FAFC]">
                Rounds <strong className="text-white">{playerRoundsWon}</strong>–
                <strong className="text-[#CBD5E1]">{botRoundsWon}</strong>
                <span className="text-[#A6C4B3] text-[11.5px]"> / {ROUNDS_TO_WIN_MATCH}</span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-[#5C8B71]">·</span>
              <span className="hidden sm:inline text-[#DCEADF]">
                Score <strong>{playerMatchScore}</strong>–{botMatchScore}
              </span>
              <span aria-hidden="true" className="text-[#5C8B71]">·</span>
              <span className="text-[#DCEADF]">
                Tricks <strong>{playerTricks}</strong>–{botTricks}
                <span className="text-[#A6C4B3] text-[11.5px]"> / {TRICKS_PER_ROUND}</span>
              </span>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={phase !== 'PLAYING' || currentTurn !== 'player' || resolvingTrick}
                aria-label="Show move hint"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#082B1A]/90 border border-[#2C6B49] hover:bg-[#104129] disabled:opacity-45 text-[12.5px] font-semibold text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hint</span>
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#082B1A]/90 border border-[#2C6B49] hover:bg-[#104129] text-[#E7EFEA] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={togglePause}
                aria-label={phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#082B1A]/90 border border-[#2C6B49] hover:bg-[#104129] text-[#E7EFEA] transition-colors cursor-pointer"
              >
                {phase === 'PAUSED' ? (
                  <Play className="w-4 h-4 fill-current" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>
            </div>
          </header>

          {/* Opponent Hand Zone */}
          <div className="flex flex-col items-center gap-2 pt-1">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#D1E4D8]">
              <span>
                {difficulty === 'relaxed'
                  ? 'Casual Bot'
                  : difficulty === 'tactical'
                    ? 'Tactical Bot'
                    : 'Master Bot'}
              </span>
              <span aria-hidden="true" className="text-[#5C8B71]">·</span>
              <span className="tabular-nums">{botHand.length} cards</span>
              {currentTurn === 'bot' && phase === 'PLAYING' && !resolvingTrick && (
                <>
                  <span aria-hidden="true" className="text-[#5C8B71]">·</span>
                  <span className="text-[#F59E0B] font-semibold">Thinking…</span>
                </>
              )}
            </div>
            <div className="flex items-center justify-center -space-x-4 sm:-space-x-5 min-h-[58px] sm:min-h-[70px]">
              {botHand.map((card) => (
                <div key={card.id} className="transition-transform duration-150">
                  <CardBack compact />
                </div>
              ))}
            </div>
          </div>

          {/* Center Battle Zone + Side Trump Card */}
          <div className="flex items-center justify-center gap-4 sm:gap-10 lg:gap-14 my-auto py-2">
            {/* Active Trick Arena */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center justify-center gap-5 sm:gap-8 min-w-[230px] sm:min-w-[290px] px-5 sm:px-8 py-4 sm:py-5 rounded-xl bg-[#093822]/55 border border-[#2C6B49]/65">
                {/* Bot played card slot */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#B7D7C5]">Opponent</span>
                  <div className="w-[96px] h-[138px] sm:w-[114px] sm:h-[164px] rounded-[10px] border border-dashed border-[#498463]/70 flex items-center justify-center">
                    {botSlotCard && (
                      <div className="transition-transform duration-200 ease-out">
                        <CardFace
                          card={botSlotCard}
                          isTrump={botSlotCard.suit === trumpSuit}
                          size="table"
                          highlight={lastTrickWinner === 'bot' ? 'winner' : 'none'}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Player played card slot */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#B7D7C5]">You</span>
                  <div className="w-[96px] h-[138px] sm:w-[114px] sm:h-[164px] rounded-[10px] border border-dashed border-[#498463]/70 flex items-center justify-center">
                    {playerSlotCard && (
                      <div className="transition-transform duration-200 ease-out">
                        <CardFace
                          card={playerSlotCard}
                          isTrump={playerSlotCard.suit === trumpSuit}
                          size="table"
                          highlight={lastTrickWinner === 'player' ? 'winner' : 'none'}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Plain-language Turn / Feedback Callout */}
              <div className="text-center text-[13px] sm:text-[14px] font-medium text-[#F1F5F9] max-w-[440px] min-h-[22px]">
                {statusMessage}
              </div>
            </div>

            {/* Trump Card & Deck Stub */}
            {trumpCard && (
              <div className="hidden md:flex flex-col items-center gap-2 px-4 py-3 rounded-xl bg-[#082B1A]/82 border border-[#2C6B49]">
                <div className="text-[11.5px] font-semibold text-[#F59E0B]">Trump Suit</div>
                <CardFace card={trumpCard} isTrump size="trump" />
                <div
                  className={`text-[12.5px] font-bold flex items-center gap-1 ${
                    SUIT_IS_RED[trumpCard.suit] ? 'text-[#FCA5A5]' : 'text-[#F8FAFC]'
                  }`}
                >
                  <span>{SUIT_SYMBOL[trumpCard.suit]}</span>
                  <span>{SUIT_LABEL[trumpCard.suit]}</span>
                </div>
                <div className="text-[11px] text-[#A6C4B3] tabular-nums">
                  {stubCount} unused in deck
                </div>
              </div>
            )}
          </div>

          {/* Mobile Compact Trump Strip */}
          {trumpCard && (
            <div className="md:hidden flex items-center justify-center gap-2 text-[12px] text-[#F8FAFC] pb-1">
              <span className="text-[#F59E0B] font-semibold">Trump:</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFDF9] font-bold ${SUIT_ICON_CLASS(
                  trumpCard.suit
                )}`}
              >
                {rankLabel(trumpCard.rank)}
                {SUIT_SYMBOL[trumpCard.suit]} {SUIT_LABEL[trumpCard.suit]}
              </span>
            </div>
          )}

          {/* Player Hand Zone */}
          <div className="flex flex-col items-center gap-2 pb-1">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#D1E4D8]">
              <span
                className={
                  currentTurn === 'player' && phase === 'PLAYING' && !resolvingTrick
                    ? 'text-[#F59E0B] font-bold'
                    : ''
                }
              >
                {currentTurn === 'player' && phase === 'PLAYING' && !resolvingTrick
                  ? 'Your Turn'
                  : 'Your Hand'}
              </span>
              <span aria-hidden="true" className="text-[#5C8B71]">·</span>
              <span className="tabular-nums">{playerHand.length} cards</span>
            </div>

            <div className="flex items-end justify-center gap-1 sm:gap-2 overflow-x-auto max-w-full px-2 pt-3 pb-1">
              {playerHand.map((card, idx) => {
                const isLegal = legalPlayerIds.has(card.id);
                const isHinted = hint?.cardId === card.id;
                const isInvalidFlash = invalidCardId === card.id;
                const interactive = phase === 'PLAYING' && currentTurn === 'player' && !resolvingTrick;

                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handlePlayPlayerCard(card)}
                    disabled={!interactive}
                    aria-label={`Play ${rankLabel(card.rank)} of ${SUIT_LABEL[card.suit]}${
                      isLegal ? '' : ' (must follow suit)'
                    }`}
                    className={`relative shrink-0 rounded-[10px] transition-[transform,opacity] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                      interactive && isLegal
                        ? 'cursor-pointer hover:-translate-y-3 hover:z-10'
                        : interactive && !isLegal
                          ? 'opacity-45 cursor-not-allowed'
                          : 'opacity-85 cursor-default'
                    } ${isHinted ? '-translate-y-3 z-10' : ''} ${
                      isInvalidFlash ? 'translate-x-1' : ''
                    }`}
                  >
                    <CardFace
                      card={card}
                      isTrump={card.suit === trumpSuit}
                      size="hand"
                      highlight={isHinted ? 'hint' : 'none'}
                    />
                    {interactive && (
                      <span
                        className="hidden lg:block absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] font-bold tabular-nums text-[#DCEADF] opacity-70"
                        aria-hidden="true"
                      >
                        {idx + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PAUSED Modal (zero backdrop-filter) */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#04170D]/72">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game Paused"
            className="w-full max-w-[360px] rounded-xl bg-[#0D3B26] border border-[#2C6B49] p-6 shadow-2xl space-y-5 text-[#F8FAFC]"
          >
            <div className="space-y-1">
              <div className="text-[12px] font-semibold text-[#F59E0B]">Emerald Trick</div>
              <h2 className="text-[22px] font-bold font-serif">Game Paused</h2>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums text-[13px]">
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Rounds</div>
                <div className="text-[18px] font-bold text-white">
                  {playerRoundsWon}–{botRoundsWon}
                </div>
              </div>
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Match Score</div>
                <div className="text-[18px] font-bold text-white">
                  {playerMatchScore}–{botMatchScore}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={togglePause}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[#FFFDF9] hover:bg-[#FEF3C7] text-[#0A2F1D] text-[14px] font-bold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Game</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#082B1A] border border-[#2C6B49] hover:bg-[#104129] text-[13px] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-[#082B1A] border border-[#2C6B49] hover:bg-[#104129] text-[13px] font-semibold cursor-pointer"
                >
                  Title Menu
                </button>
              </div>
              <button
                type="button"
                onClick={onExit}
                className="w-full h-9 text-[12.5px] font-medium text-[#B7D7C5] hover:text-white cursor-pointer"
              >
                Back to NEXORA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ROUND_SUMMARY Modal */}
      {phase === 'ROUND_SUMMARY' && roundSummary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#04170D]/72">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Round Summary"
            className="w-full max-w-[400px] rounded-xl bg-[#0D3B26] border border-[#2C6B49] p-6 shadow-2xl space-y-5 text-[#F8FAFC]"
          >
            <div className="space-y-1">
              <div className="text-[12px] font-semibold text-[#F59E0B]">
                Round {roundSummary.roundNumber} Complete
              </div>
              <h2 className="text-[24px] font-bold font-serif">
                {roundSummary.winner === 'player' ? 'You Won This Round' : 'Opponent Took This Round'}
              </h2>
              {roundSummary.bonusLabel && (
                <p className="text-[13px] text-[#DCEADF]">{roundSummary.bonusLabel}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Tricks Taken</div>
                <div className="text-[20px] font-bold text-white">
                  {roundSummary.playerTricks}–{roundSummary.botTricks}
                </div>
              </div>
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Points Earned</div>
                <div className="text-[20px] font-bold text-[#F59E0B]">
                  +{roundSummary.playerPointsEarned} / +{roundSummary.botPointsEarned}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[13px] text-[#DCEADF] tabular-nums">
              <span>
                Rounds: <strong className="text-white">{playerRoundsWon}</strong>–
                <strong className="text-white">{botRoundsWon}</strong> (first to {ROUNDS_TO_WIN_MATCH})
              </span>
              <span>
                Match: <strong className="text-white">{playerMatchScore}</strong>–{botMatchScore}
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                startNewRound(
                  roundNumber + 1,
                  roundSummary.winner === 'bot' ? 'bot' : 'player'
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[#FFFDF9] hover:bg-[#FEF3C7] text-[#0A2F1D] text-[14px] font-bold cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Deal Round {roundNumber + 1}</span>
            </button>
          </div>
        </div>
      )}

      {/* GAME_OVER Modal */}
      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#04170D]/76">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Match Finished"
            className="w-full max-w-[420px] rounded-xl bg-[#0D3B26] border border-[#2C6B49] p-6 shadow-2xl space-y-5 text-[#F8FAFC]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[12px] font-semibold text-[#F59E0B]">Match Complete</div>
                <h2 className="text-[26px] font-bold font-serif">
                  {matchWon ? 'Victory at the Table' : 'Opponent Wins the Match'}
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#F59E0B] tabular-nums">
                <Trophy className="w-4 h-4" />
                <span>{stats.bestScore}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Final Rounds</div>
                <div className="text-[22px] font-bold text-white">
                  {playerRoundsWon}–{botRoundsWon}
                </div>
              </div>
              <div className="rounded-lg bg-[#082B1A] border border-[#24593C] p-3">
                <div className="text-[#A6C4B3] text-[11px]">Match Score</div>
                <div className="text-[22px] font-bold text-[#F59E0B]">
                  {playerMatchScore}–{botMatchScore}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => startNewMatch()}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[#FFFDF9] hover:bg-[#FEF3C7] text-[#0A2F1D] text-[14px] font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-[#082B1A] border border-[#2C6B49] hover:bg-[#104129] text-[13px] font-semibold cursor-pointer"
                >
                  Title Menu
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-[#082B1A] border border-[#2C6B49] hover:bg-[#104129] text-[13px] font-semibold cursor-pointer"
                >
                  Back to NEXORA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
