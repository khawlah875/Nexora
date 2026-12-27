export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type TrickDifficulty = 'relaxed' | 'tactical' | 'master';
export type TrickGamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';
export type TrickActor = 'player' | 'bot';

export interface PlayingCard {
  id: string;
  suit: CardSuit;
  rank: number; // 2..14 (11=J, 12=Q, 13=K, 14=A)
}

export interface CompletedTrickRecord {
  trickNumber: number;
  leadActor: TrickActor;
  leadCard: PlayingCard;
  followCard: PlayingCard;
  winner: TrickActor;
  usedTrump: boolean;
}

export interface RoundSummaryRecord {
  roundNumber: number;
  winner: TrickActor;
  playerTricks: number;
  botTricks: number;
  trumpSuit: CardSuit;
  playerPointsEarned: number;
  botPointsEarned: number;
  bonusLabel: string;
}

export interface TrickHint {
  cardId: string;
  reason: string;
}

export interface TrickPersistedStats {
  bestScore: number;
  matchesWon: number;
  matchesPlayed: number;
}

export const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_LABEL: Record<CardSuit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  clubs: 'Clubs',
};

export const SUIT_IS_RED: Record<CardSuit, boolean> = {
  spades: false,
  hearts: true,
  diamonds: true,
  clubs: false,
};

export const TRICKS_PER_ROUND = 9;
export const ROUNDS_TO_WIN_MATCH = 3;
export const STATS_STORAGE_KEY = 'nexora_emerald_trick_stats_v1';

export function rankLabel(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function cardLabel(card: PlayingCard): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

export function loadPersistedStats(): TrickPersistedStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { bestScore: 0, matchesWon: 0, matchesPlayed: 0 };
    const parsed = JSON.parse(raw) as Partial<TrickPersistedStats>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? parsed.matchesPlayed : 0,
    };
  } catch {
    return { bestScore: 0, matchesWon: 0, matchesPlayed: 0 };
  }
}

export function savePersistedStats(stats: TrickPersistedStats): void {
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function createShuffledDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank += 1) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function sortHand(hand: PlayingCard[], trumpSuit: CardSuit): PlayingCard[] {
  const order: Record<CardSuit, number> = {
    spades: 0,
    hearts: 1,
    clubs: 2,
    diamonds: 3,
  };
  return [...hand].sort((a, b) => {
    const aTrump = a.suit === trumpSuit ? 1 : 0;
    const bTrump = b.suit === trumpSuit ? 1 : 0;
    if (aTrump !== bTrump) return bTrump - aTrump;
    if (order[a.suit] !== order[b.suit]) return order[a.suit] - order[b.suit];
    return b.rank - a.rank;
  });
}

export function dealRound(cardsPerPlayer = TRICKS_PER_ROUND): {
  playerHand: PlayingCard[];
  botHand: PlayingCard[];
  trumpCard: PlayingCard;
  stubCount: number;
} {
  const deck = createShuffledDeck();
  const rawPlayer = deck.slice(0, cardsPerPlayer);
  const rawBot = deck.slice(cardsPerPlayer, cardsPerPlayer * 2);
  const trumpCard = deck[cardsPerPlayer * 2];
  const stubCount = deck.length - (cardsPerPlayer * 2 + 1);
  return {
    playerHand: sortHand(rawPlayer, trumpCard.suit),
    botHand: sortHand(rawBot, trumpCard.suit),
    trumpCard,
    stubCount,
  };
}

export function getLegalCards(
  hand: PlayingCard[],
  leadCard: PlayingCard | null
): PlayingCard[] {
  if (!leadCard) return hand;
  const matching = hand.filter((c) => c.suit === leadCard.suit);
  return matching.length > 0 ? matching : hand;
}

export function resolveTrickWinner(
  leadActor: TrickActor,
  leadCard: PlayingCard,
  followCard: PlayingCard,
  trumpSuit: CardSuit
): { winner: TrickActor; usedTrump: boolean } {
  const followActor: TrickActor = leadActor === 'player' ? 'bot' : 'player';
  const leadTrump = leadCard.suit === trumpSuit;
  const followTrump = followCard.suit === trumpSuit;

  if (leadTrump && followTrump) {
    return {
      winner: followCard.rank > leadCard.rank ? followActor : leadActor,
      usedTrump: true,
    };
  }
  if (followTrump && !leadTrump) {
    return { winner: followActor, usedTrump: true };
  }
  if (leadTrump && !followTrump) {
    return { winner: leadActor, usedTrump: false };
  }
  if (followCard.suit === leadCard.suit && followCard.rank > leadCard.rank) {
    return { winner: followActor, usedTrump: false };
  }
  return { winner: leadActor, usedTrump: false };
}

function wouldBeat(
  candidate: PlayingCard,
  leadCard: PlayingCard,
  trumpSuit: CardSuit
): boolean {
  const res = resolveTrickWinner('player', leadCard, candidate, trumpSuit);
  return res.winner === 'bot';
}

function countRemainingHigher(
  card: PlayingCard,
  playedIds: Set<string>,
  ownHand: PlayingCard[]
): number {
  let count = 0;
  for (let r = card.rank + 1; r <= 14; r += 1) {
    const id = `${card.suit}-${r}`;
    if (!playedIds.has(id) && !ownHand.some((c) => c.id === id)) {
      count += 1;
    }
  }
  return count;
}

export function chooseBestCard(
  hand: PlayingCard[],
  leadCard: PlayingCard | null,
  trumpSuit: CardSuit,
  difficulty: TrickDifficulty,
  playedCards: PlayingCard[]
): TrickHint {
  const legal = getLegalCards(hand, leadCard);
  if (legal.length === 1) {
    return {
      cardId: legal[0].id,
      reason: `Only legal play: ${cardLabel(legal[0])}.`,
    };
  }

  const playedIds = new Set(playedCards.map((c) => c.id));

  // Relaxed AI picks playfully with mild winning instinct
  if (difficulty === 'relaxed') {
    if (leadCard) {
      const winners = legal.filter((c) => wouldBeat(c, leadCard, trumpSuit));
      if (winners.length > 0 && Math.random() < 0.55) {
        const pick = [...winners].sort((a, b) => a.rank - b.rank)[0];
        return { cardId: pick.id, reason: `Win the trick with ${cardLabel(pick)}.` };
      }
    }
    const pick = legal[Math.floor(Math.random() * legal.length)];
    return { cardId: pick.id, reason: `Play ${cardLabel(pick)}.` };
  }

  // FOLLOWING
  if (leadCard) {
    const winners = legal.filter((c) => wouldBeat(c, leadCard, trumpSuit));
    const nonTrumpWinners = winners.filter((c) => c.suit !== trumpSuit);
    const trumpWinners = winners.filter((c) => c.suit === trumpSuit);

    if (nonTrumpWinners.length > 0) {
      const sorted = [...nonTrumpWinners].sort((a, b) => a.rank - b.rank);
      const pick = sorted[0];
      return {
        cardId: pick.id,
        reason: `Follow suit and win cheaply with ${cardLabel(pick)}.`,
      };
    }

    if (trumpWinners.length > 0) {
      const sortedTrumps = [...trumpWinners].sort((a, b) => a.rank - b.rank);
      const lowestTrump = sortedTrumps[0];
      // If leading card is trump, beat it cheaply
      if (leadCard.suit === trumpSuit) {
        return {
          cardId: lowestTrump.id,
          reason: `Take trump lead cheaply with ${cardLabel(lowestTrump)}.`,
        };
      }
      // On master, avoid spending a very high trump (Q/K/A) on a low non-trump unless few trumps left
      const isHighTrump = lowestTrump.rank >= 12;
      const worthTrumping =
        difficulty === 'tactical' || !isHighTrump || leadCard.rank >= 11 || hand.length <= 4;
      if (worthTrumping) {
        return {
          cardId: lowestTrump.id,
          reason: `Trump with ${cardLabel(lowestTrump)} to capture ${cardLabel(leadCard)}.`,
        };
      }
    }

    // Cannot win (or saving trump) — discard lowest non-trump card first
    const nonTrumps = legal.filter((c) => c.suit !== trumpSuit);
    const pool = nonTrumps.length > 0 ? nonTrumps : legal;
    const discard = [...pool].sort((a, b) => a.rank - b.rank)[0];
    return {
      cardId: discard.id,
      reason: `Save stronger cards and discard ${cardLabel(discard)}.`,
    };
  }

  // LEADING
  const nonTrumps = legal.filter((c) => c.suit !== trumpSuit);

  // Guaranteed non-trump winners (no higher card of same suit unplayed)
  const bossNonTrumps = nonTrumps.filter(
    (c) => countRemainingHigher(c, playedIds, hand) === 0 && c.rank >= 11
  );
  if (bossNonTrumps.length > 0) {
    const pick = [...bossNonTrumps].sort((a, b) => b.rank - a.rank)[0];
    return {
      cardId: pick.id,
      reason: `Lead boss ${cardLabel(pick)} to force a follow or trump.`,
    };
  }

  // Master difficulty: pull trumps when holding a strong trump majority, else lead short suit
  if (difficulty === 'master') {
    const trumps = legal.filter((c) => c.suit === trumpSuit);
    const bossTrumps = trumps.filter(
      (c) => countRemainingHigher(c, playedIds, hand) === 0 && c.rank >= 12
    );
    if (trumps.length >= 3 && bossTrumps.length > 0) {
      const pick = bossTrumps[0];
      return {
        cardId: pick.id,
        reason: `Draw out enemy trumps with ${cardLabel(pick)}.`,
      };
    }

    if (nonTrumps.length > 0) {
      const suitCounts = new Map<CardSuit, number>();
      for (const c of nonTrumps) {
        suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
      }
      const pick = [...nonTrumps].sort((a, b) => {
        const ca = suitCounts.get(a.suit) ?? 1;
        const cb = suitCounts.get(b.suit) ?? 1;
        if (ca !== cb) return ca - cb;
        return a.rank - b.rank;
      })[0];
      return {
        cardId: pick.id,
        reason: `Lead low ${cardLabel(pick)} from your shortest suit.`,
      };
    }
  }

  // Tactical default lead: lead middle/low non-trump to keep Aces/trumps flexible
  if (nonTrumps.length > 0) {
    const sorted = [...nonTrumps].sort((a, b) => a.rank - b.rank);
    const pick = sorted[0];
    return {
      cardId: pick.id,
      reason: `Lead ${cardLabel(pick)} to probe the opponent's suit.`,
    };
  }

  const lowestTrump = [...legal].sort((a, b) => a.rank - b.rank)[0];
  return {
    cardId: lowestTrump.id,
    reason: `Lead lowest trump ${cardLabel(lowestTrump)}.`,
  };
}

export function scoreRound(
  playerTricks: number,
  botTricks: number,
  roundNumber: number,
  trumpSuit: CardSuit
): RoundSummaryRecord {
  const winner: TrickActor = playerTricks > botTricks ? 'player' : 'bot';
  let playerBonus = 0;
  let botBonus = 0;
  let bonusLabel = '';

  if (playerTricks === TRICKS_PER_ROUND) {
    playerBonus = 3;
    bonusLabel = 'Clean sweep (+3)';
  } else if (playerTricks >= 6) {
    playerBonus = 2;
    bonusLabel = 'Strong majority (+2)';
  } else if (botTricks === TRICKS_PER_ROUND) {
    botBonus = 3;
    bonusLabel = 'Bot clean sweep (+3)';
  } else if (botTricks >= 6) {
    botBonus = 2;
    bonusLabel = 'Bot majority (+2)';
  }

  return {
    roundNumber,
    winner,
    playerTricks,
    botTricks,
    trumpSuit,
    playerPointsEarned: playerTricks + playerBonus,
    botPointsEarned: botTricks + botBonus,
    bonusLabel,
  };
}

export class TrickAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, f1), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  deal() {
    this.tone(420, 210, 0.06, 'triangle', 0.05);
    this.tone(480, 240, 0.06, 'triangle', 0.04, 0.07);
    this.tone(540, 260, 0.06, 'triangle', 0.04, 0.14);
  }

  playCard() {
    this.tone(360, 145, 0.075, 'triangle', 0.075);
  }

  invalid() {
    this.tone(175, 130, 0.12, 'sine', 0.065);
  }

  hint() {
    this.tone(560, 740, 0.12, 'sine', 0.05);
  }

  trickWin() {
    this.tone(523.25, 523.25, 0.11, 'triangle', 0.065, 0);
    this.tone(659.25, 659.25, 0.16, 'triangle', 0.07, 0.08);
  }

  trickLose() {
    this.tone(330, 262, 0.14, 'sine', 0.055, 0);
    this.tone(246.94, 220, 0.18, 'sine', 0.045, 0.09);
  }

  roundVictory() {
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.07, 0);
    this.tone(659.25, 659.25, 0.14, 'triangle', 0.07, 0.1);
    this.tone(783.99, 783.99, 0.28, 'triangle', 0.08, 0.2);
  }

  roundDefeat() {
    this.tone(349.23, 329.63, 0.18, 'sine', 0.055, 0);
    this.tone(293.66, 261.63, 0.28, 'sine', 0.05, 0.14);
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
