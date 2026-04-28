/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Swords, 
  Heart, 
  Activity, 
  Target, 
  Coins, 
  Shield, 
  Zap, 
  User as UserIcon, 
  PawPrint, 
  Trophy, 
  Castle, 
  ShoppingCart,
  ChevronRight,
  LogOut,
  Mail,
  Sparkles,
  BookOpen,
  Info,
  Map as MapIcon
} from 'lucide-react';
import { auth, db, signInWithGoogle, logout, onAuthStateChanged, User } from './lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';

// --- Constants ---
const TYPE_COLORS: Record<string, string> = {
  damage: '#22c55e',
  regen: '#f43f5e',
  gold: '#fbbf24',
  defense: '#6366f1'
};

const RARITY_STYLES: Record<Rarity, { color: string, shadow: string, glow: string, bg: string }> = {
  common: { color: '#71717a', shadow: 'shadow-zinc-500/20', glow: 'rgba(113, 113, 122, 0.4)', bg: 'bg-zinc-800' },
  rare: { color: '#60a5fa', shadow: 'shadow-blue-500/30', glow: 'rgba(96, 165, 251, 0.5)', bg: 'bg-blue-900/20' },
  epic: { color: '#a855f7', shadow: 'shadow-purple-500/40', glow: 'rgba(168, 85, 247, 0.6)', bg: 'bg-purple-900/20' },
  legendary: { color: '#fbbf24', shadow: 'shadow-yellow-500/50', glow: 'rgba(251, 191, 36, 0.8)', bg: 'bg-amber-900/20' }
};

const WORLD_MAP = [
  { 
    id: 'forest', 
    name: 'Whispering Woods', 
    startStage: 1, 
    endStage: 19, 
    color: 'text-green-500', 
    bgColor: 'bg-green-500', 
    description: 'A lush green forest where pathfinders often lose their way.',
    boss: {
      name: 'Elder Treant',
      emoji: '🌳',
      mechanic: 'Root Bind',
      description: 'Heals 5% HP every 10 seconds if not attacked.',
      hpMult: 15
    }
  },
  { 
    id: 'desert', 
    name: 'Scorched Sands', 
    startStage: 20, 
    endStage: 49, 
    color: 'text-yellow-500', 
    bgColor: 'bg-yellow-500', 
    description: 'Endless dunes of golden sand and ancient hidden temples.',
    boss: {
      name: 'Desert Sphinx',
      emoji: '🦁',
      mechanic: 'Sandstorm',
      description: 'Reduces player crit chance by 50% during the fight.',
      hpMult: 20
    }
  },
  { 
    id: 'arctic', 
    name: 'Frozen Tundra', 
    startStage: 50, 
    endStage: 99, 
    color: 'text-blue-400', 
    bgColor: 'bg-blue-400', 
    description: 'A land of eternal ice where only the strongest survive.',
    boss: {
      name: 'Frost Wyrm',
      emoji: '🐲',
      mechanic: 'Deep Freeze',
      description: 'Freezes player health regen for 5 seconds every 15 seconds.',
      hpMult: 25
    }
  },
  { 
    id: 'volcano', 
    name: 'Magma Peaks', 
    startStage: 100, 
    endStage: 199, 
    color: 'text-red-500', 
    bgColor: 'bg-red-500', 
    description: 'A volatile region flowing with fire and molten metal.',
    boss: {
      name: 'Flame Demon',
      emoji: '🔥',
      mechanic: 'Lava Burst',
      description: 'Deals 10% of player max HP as true damage every 8 seconds.',
      hpMult: 30
    }
  },
  { 
    id: 'void', 
    name: 'Celestial Void', 
    startStage: 200, 
    endStage: 9999, 
    color: 'text-purple-500', 
    bgColor: 'bg-purple-500', 
    description: 'The boundary between reality and the great unknown.',
    boss: {
      name: 'Void Herald',
      emoji: '👁️',
      mechanic: 'Reality Warp',
      description: 'Inverts screen colors and doubles player pet damage.',
      hpMult: 50
    }
  }
];

const PET_CATALOG = [
  { 
    id: 'slime', 
    name: 'Mini Slime', 
    emoji: '💧',
    type: 'damage' as const, 
    baseValue: 5, 
    description: 'A squishy blob that packs a punch.',
    lore: 'Slimes are the cornerstone of any adventure. This particular variety is remarkably resilient, formed from the overflow of ancient magical springs.',
    trivia: 'Mini Slimes are actually 90% water and 10% pure spite.',
    secret: 'Legend says a Slime King once ruled the Sticklands, and every mini slime carries a microscopic piece of his crown.',
    ability: { name: 'Slime Surge', description: '+100% Damage', cooldown: 30, duration: 10 }
  },
  { 
    id: 'dragon', 
    name: 'Baby Drake', 
    emoji: '🐲',
    type: 'regen' as const, 
    baseValue: 1, 
    description: 'A descendant of the ancient fire breathers.',
    lore: 'Born in the heart of volcanic crags, these drakes cannot breathe fire yet, but their presence accelerates the body\'s natural healing.',
    trivia: 'Baby Drakes collect shiny things, but mostly just spoons.',
    secret: 'They are actually related to large lizards that ate too many spicy peppers centuries ago.',
    ability: { name: 'Drake Guard', description: '+2000% Regen', cooldown: 45, duration: 8 }
  },
  { 
    id: 'cat', 
    name: 'Wealthy Neko', 
    emoji: '🐈',
    type: 'gold' as const, 
    baseValue: 0.2, 
    description: 'Calls upon the spirits of fortune.',
    lore: 'A mystical feline that wandered into the spirit realm and returned with a golden coin that never disappears.',
    trivia: 'The Wealthy Neko refuses to hunt mice; it prefers to hire other pets for the job.',
    secret: 'The bell around its neck rings at a frequency that only gold can hear.',
    ability: { name: 'Midas Paw', description: 'Triple Gold Gain', cooldown: 60, duration: 10 }
  },
  { 
    id: 'wolf', 
    name: 'Dire Pup', 
    emoji: '🐺',
    type: 'damage' as const, 
    baseValue: 8, 
    description: 'Fiercely loyal and extremely aggressive.',
    lore: 'The runt of a Dire Wolf pack, abandoned for being "too small." Its rage makes it hit harder than its larger siblings.',
    trivia: 'Has a soft spot for squeaky toys, though it will deny this if asked.',
    secret: 'Its howl can actually be heard in the future by approximately three seconds.',
    ability: { name: 'Blood Howl', description: '+50% Crit Chance', cooldown: 40, duration: 8 }
  },
  { 
    id: 'owl', 
    name: 'Sage Hoot', 
    emoji: '🦉',
    type: 'regen' as const, 
    baseValue: 2, 
    description: 'Wise beyond its years, mending wounds with magic.',
    lore: 'These owls spend their nights reading the constellations. They use lunar energy to mend the wounds of their chosen warriors.',
    trivia: 'Can turn its head 360 degrees, which it uses solely to judge your combat decisions.',
    secret: 'Sage Hoots are actually the reincarnations of librarians who never returned their books.',
    ability: { name: 'Lunar Mending', description: 'Instant Heal 50% HP', cooldown: 60, duration: 0 }
  },
  { 
    id: 'pig', 
    name: 'Golden Swine', 
    emoji: '🐷',
    type: 'gold' as const, 
    baseValue: 0.5, 
    description: 'Sniffs out buried treasures and hidden coins.',
    lore: 'A pig that accidentally fell into a mountain of melted gold. It emerged transformed, with an nose for the finest treasures.',
    trivia: 'Its favorite snack is a perfectly toasted truffle dipped in liquid gold.',
    secret: 'It doesn\'t actually find gold; it creates it through sheer willpower whenever it smells mud.',
    ability: { name: 'Truffle Hunt', description: 'Instant Gold Burst', cooldown: 50, duration: 0 }
  },
  { 
    id: 'bat', 
    name: 'Shadow Bat', 
    emoji: '🦇',
    type: 'damage' as const, 
    baseValue: 6, 
    description: 'A nocturnal hunter that steals life.',
    lore: 'These bats dwell in the deepest caverns. They have learned to convert the vitality of their prey into strength for their masters.',
    trivia: 'Shadow bats are actually very polite when not hungry.',
    secret: 'They once served the Vampire Lord as scouts before he was defeated.',
    ability: { name: 'Vampire Bite', description: 'Attack Leech HP', cooldown: 35, duration: 10 }
  },
  { 
    id: 'turtle', 
    name: 'Stone Turtle', 
    emoji: '🐢',
    type: 'regen' as const, 
    baseValue: 3, 
    description: 'Unshakable and incredibly sturdy.',
    lore: 'Ancient turtles that have lived for centuries. Their shells are as hard as mountain bedrock.',
    trivia: 'Often mistaken for large boulders by unwary travelers.',
    secret: 'The patterns on its shell are actually a map to buried treasure.',
    ability: { name: 'Fortress', description: '-80% Damage Taken', cooldown: 50, duration: 12 }
  },
  { 
    id: 'panda', 
    name: 'Spirit Panda', 
    emoji: '🐼',
    type: 'damage' as const, 
    baseValue: 10, 
    description: 'A master of martial arts and inner peace.',
    lore: 'Pandas who have attained enlightenment. They can tap into a spiritual reservoir to empower all nearby allies.',
    trivia: 'Meditates for 20 hours a day, snacks for the other 4.',
    secret: 'The bamboo it carries is actually a masterwork celestial staff.',
    ability: { name: 'Nature\'s Boon', description: 'Double Pet Bonuses', cooldown: 60, duration: 15 }
  },
];

const EQUIPMENT_CATALOG: Record<EquipmentSlot, Omit<Equipment, 'instanceId' | 'rarity' | 'level' | 'owned' | 'id'>[]> = {
  weapon: [
    { name: 'Stick of Doom', emoji: '🥢', slot: 'weapon', stats: { damage: 10 } },
    { name: 'Wooden Sword', emoji: '🗡️', slot: 'weapon', stats: { damage: 25 } },
    { name: 'Steel Blade', emoji: '⚔️', slot: 'weapon', stats: { damage: 60 } },
    { name: 'Dragon Slayer', emoji: '🐲', slot: 'weapon', stats: { damage: 150 } },
  ],
  armor: [
    { name: 'Tattered Rags', emoji: '👕', slot: 'armor', stats: { health: 50 } },
    { name: 'Leather Tunic', emoji: '🧥', slot: 'armor', stats: { health: 150 } },
    { name: 'Iron Plate', emoji: '🛡️', slot: 'armor', stats: { health: 400 } },
    { name: 'Titanium Shell', emoji: '💎', slot: 'armor', stats: { health: 1000 } },
  ],
  helmet: [
    { name: 'Straw Hat', emoji: '👒', slot: 'helmet', stats: { regen: 1 } },
    { name: 'Iron Cap', emoji: '🪖', slot: 'helmet', stats: { health: 100, regen: 2 } },
    { name: 'Knight Helmet', emoji: '🛡️', slot: 'helmet', stats: { health: 250, regen: 5 } },
  ],
  accessory: [
    { name: 'Brass Ring', emoji: '💍', slot: 'accessory', stats: { critChance: 0.05 } },
    { name: 'Lucky Charm', emoji: '🍀', slot: 'accessory', stats: { goldMult: 0.2 } },
    { name: 'Ruby Amulet', emoji: '💎', slot: 'accessory', stats: { damage: 20, health: 100 } },
  ]
};

// --- Types ---
interface Entity {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'idle' | 'running' | 'attacking' | 'hurt' | 'dead';
  color: string;
  isBoss?: boolean;
  bossName?: string;
  mana?: number; // Used for mechanic timers
}

interface DamageNumber {
  id: number;
  x: number;
  y: number;
  value: string;
  isCrit: boolean;
  opacity: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

  // --- New Types ---
type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
type EquipmentSlot = 'weapon' | 'armor' | 'helmet' | 'accessory';

interface Equipment {
  id: string;
  instanceId: string;
  name: string;
  emoji: string;
  slot: EquipmentSlot;
  rarity: Rarity;
  level: number;
  stats: {
    damage?: number;
    health?: number;
    regen?: number;
    critChance?: number;
    goldMult?: number;
  };
  owned: boolean;
}

interface Pet {
  id: string;
  instanceId: string;
  name: string;
  emoji: string;
  level: number;
  abilityLevel: number; // New field
  evolutionStage: number; // 0 = Base, 1 = Evolved, 2 = Ascended
  type: 'damage' | 'gold' | 'regen';
  baseValue: number;
  rarity: Rarity;
  owned: boolean;
  abilityName?: string;
  abilityCooldown?: number; // In seconds
  abilityDuration?: number; // In seconds
}

// --- Helpers ---
const formatNumber = (num: number) => {
  if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return Math.floor(num).toString();
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen bg-black flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
          className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return <Game user={user} />;
}

function LoginScreen() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setError(null);
    try {
      await signInWithGoogle();
      // onAuthStateChanged will handle the redirect/popup result
    } catch (err: any) {
      console.error('Login Error:', err);
      let msg = err.message || 'Failed to sign in. Please try again.';
      if (err.code === 'auth/popup-closed-by-user') {
        msg = 'Sign-in window was closed. Please try again and make sure to complete the login in the popup.';
      } else if (err.code === 'auth/cancelled-popup-request') {
        msg = 'Only one sign-in window can be open at a time.';
      } else if (err.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your connection.';
      }
      setError(msg);
      setIsLoggingIn(false);
    }
  };

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  return (
    <div className="h-screen bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.1),transparent)]" />
      <div className="absolute -top-40 -left-40 w-80 h-80 bg-indigo-500/10 blur-[120px] rounded-full" />
      <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-yellow-500/10 blur-[120px] rounded-full" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm z-10 text-center"
      >
        <div className="mb-12 relative">
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 4 }}
            className="w-24 h-24 bg-zinc-900 rounded-[2rem] border-2 border-yellow-500/50 flex items-center justify-center mx-auto shadow-2xl shadow-yellow-500/20"
          >
            <Swords className="w-12 h-12 text-yellow-500" />
          </motion.div>
          <h1 className="mt-8 text-4xl font-display font-black text-white italic uppercase tracking-tighter">
            Epic Stickman <span className="text-yellow-500">Idle</span>
          </h1>
          <p className="text-zinc-500 text-sm font-bold uppercase tracking-widest mt-2 italic px-4">Bago makapg laro, gumawa ng account</p>
        </div>

        <div className="space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl text-red-400 text-[10px] font-black uppercase mb-4 space-y-2">
              <p>{error}</p>
              {isMobile && (
                <p className="border-t border-red-500/20 pt-2 text-zinc-500 normal-case font-medium">
                  Tip: If using mobile, try opening the app in a new tab for a better experience.
                </p>
              )}
            </div>
          )}

          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className={`w-full py-4 bg-white hover:bg-zinc-100 text-black font-black rounded-2xl flex items-center justify-center gap-3 transition-all shadow-xl active:scale-95 ${isLoggingIn ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isLoggingIn ? (
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                className="w-5 h-5 border-2 border-black border-t-transparent rounded-full"
              />
            ) : (
              <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" referrerPolicy="no-referrer" />
            )}
            {isLoggingIn ? 'SIGNING IN...' : 'Sign in with Google'}
          </button>
          
          <div className="flex items-center gap-4 my-8">
            <div className="h-px flex-1 bg-zinc-800" />
            <span className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">Adventure Awaits</span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>

          <p className="text-zinc-600 text-[10px] font-black uppercase max-w-[200px] mx-auto leading-relaxed">
            Your progress will be saved automatically to the cloud across all your devices.
          </p>
        </div>
      </motion.div>
    </div>
  );
}

function Game({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState<'hero' | 'pet' | 'quest' | 'castle' | 'shop' | 'map' | 'gallery'>('hero');
  const [selectedGalleryPetId, setSelectedGalleryPetId] = useState<string | null>(null);
  const [hitStop, setHitStop] = useState(0);
  const [isSummoning, setIsSummoning] = useState(false);
  const [summonResult, setSummonResult] = useState<(Pet & { isNew?: boolean }) | null>(null);
  const [evolvingPetId, setEvolvingPetId] = useState<string | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [bossAlert, setBossAlert] = useState<string | null>(null);
  const [activeBossId, setActiveBossId] = useState<string | null>(null);
  
  // Pet Ability State
  const [activeAbility, setActiveAbility] = useState<{ id: string, name: string, endTime: number, level: number } | null>(null);
  const [abilityCooldowns, setAbilityCooldowns] = useState<Record<string, number>>({});

  // --- Game State ---
  const [gold, setGold] = useState(100);
  const [stage, setStage] = useState(1);
  const [enemiesKilled, setEnemiesKilled] = useState(0);
  const [playerEvolution, setPlayerEvolution] = useState(0);
  
  // Upgrade Levels
  const [attackLv, setAttackLv] = useState(1);
  const [healthLv, setHealthLv] = useState(1);
  const [regenLv, setRegenLv] = useState(1);
  const [critLv, setCritLv] = useState(1);

  // --- Pet State ---
  const [activePetId, setActivePetId] = useState<string | null>(null);
  const [pets, setPets] = useState<Pet[]>([
    { id: 'slime', instanceId: 's1', name: 'Mini Slime', emoji: '💧', level: 1, abilityLevel: 1, evolutionStage: 0, type: 'damage', baseValue: 5, owned: true, rarity: 'common' },
  ]);

  // --- Equipment State ---
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [equipped, setEquipped] = useState<Record<EquipmentSlot, string | null>>({
    weapon: null,
    armor: null,
    helmet: null,
    accessory: null
  });

  // --- Cloud Sync ---
  useEffect(() => {
    if (!user) return;

    const docRef = doc(db, 'users', user.uid);
    
    // Initial fetch
    getDoc(docRef).then((docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGold(data.gold ?? 100);
        setStage(data.stage ?? 1);
        setEnemiesKilled(data.enemiesKilled ?? 0);
        setPlayerEvolution(data.playerEvolution ?? 0);
        if (data.upgrades) {
          setAttackLv(data.upgrades.attack ?? 1);
          setHealthLv(data.upgrades.health ?? 1);
          setRegenLv(data.upgrades.regen ?? 1);
          setCritLv(data.upgrades.crit ?? 1);
        }
        if (data.pets) setPets(data.pets);
        if (data.activePetId !== undefined) setActivePetId(data.activePetId);
        if (data.equipment) setEquipment(data.equipment);
        if (data.equipped) setEquipped(data.equipped);
      }
      setIsInitialLoad(false);
    }).catch(err => {
      console.error('Error fetching data:', err);
      setCloudError('Failed to load save data. Using local progress.');
      setIsInitialLoad(false);
    });
  }, [user]);

  const [isRevealed, setIsRevealed] = useState(false);

  // Auto-save logic
  useEffect(() => {
    if (isInitialLoad || !user) return;

    const saveTimeout = setTimeout(async () => {
      try {
        await setDoc(doc(db, 'users', user.uid), {
          gold,
          stage,
          enemiesKilled,
          playerEvolution,
          upgrades: {
            attack: attackLv,
            health: healthLv,
            regen: regenLv,
            crit: critLv
          },
          pets,
          activePetId,
          equipment,
          equipped,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        console.error('Error saving to cloud:', error);
      }
    }, 2000); // Save every 2 seconds if changes occur

    return () => clearTimeout(saveTimeout);
  }, [gold, stage, enemiesKilled, playerEvolution, attackLv, healthLv, regenLv, critLv, pets, activePetId, equipment, equipped, isInitialLoad, user]);

  useEffect(() => {
    if (summonResult) {
      setIsRevealed(false);
    }
  }, [summonResult]);

  const rarityMult = (r: Rarity) => {
    switch(r) {
      case 'rare': return 1.5;
      case 'epic': return 2.5;
      case 'legendary': return 5;
      default: return 1;
    }
  };

  const rarityColor = (r: Rarity) => {
    switch(r) {
      case 'rare': return 'text-blue-400';
      case 'epic': return 'text-purple-400';
      case 'legendary': return 'text-amber-400';
      default: return 'text-zinc-400';
    }
  };

  const activePet = useMemo(() => pets.find(p => p.instanceId === activePetId), [pets, activePetId]);

  const galleryPets = useMemo(() => {
    return PET_CATALOG.map(catalogItem => {
      const allOwnedOfType = pets.filter((p: any) => p.id === catalogItem.id && p.owned);
      const isDiscovered = allOwnedOfType.length > 0;
      const best = allOwnedOfType.reduce((prev: any, current: any) => {
          if (!prev) return current;
          if (current.evolutionStage > prev.evolutionStage) return current;
          if (current.evolutionStage === prev.evolutionStage && current.level > prev.level) return current;
          return prev;
      }, null);
      return { ...catalogItem, isDiscovered, best };
    });
  }, [pets]);

  // --- Refs ---
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const lastUpdateRef = useRef<number>(0);
  
  // Entities
  const playerRef = useRef<Entity>({
    x: 100,
    y: 0,
    hp: 100,
    maxHp: 100,
    state: 'idle',
    color: '#ffffff'
  });

  const enemiesRef = useRef<Entity[]>([]);
  const damageNumbersRef = useRef<DamageNumber[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const nextDamageId = useRef(0);
  const lastSpawnTime = useRef(0);

    // Derived Stats
    const playerStats = useMemo(() => {
      let petDamageBonus = 0;
      let petRegenBonus = 0;

      if (activePet && activePet.owned) {
        let petBonusMult = 1;
        const now = Date.now();
        if (activeAbility && now < activeAbility.endTime && activeAbility.id === 'panda') {
          petBonusMult = 2 * (1 + (activeAbility.level - 1) * 0.2);
        }

        const mult = rarityMult(activePet.rarity) * Math.pow(2, activePet.evolutionStage) * petBonusMult;
        if (activePet.type === 'damage') petDamageBonus = activePet.baseValue * activePet.level * mult;
        if (activePet.type === 'regen') petRegenBonus = activePet.baseValue * activePet.level * mult;
      }

      // Ability Modifiers
      let abilityDmgMult = 1;
      let abilityGoldMult = 1;
      let abilityCritFlat = 0;
      let abilityRegenMult = 1;
      let abilityDmgTakenMult = 1;

      const now = Date.now();
      if (activeAbility && now < activeAbility.endTime) {
        const effectScale = 1 + (activeAbility.level - 1) * 0.2;
        if (activeAbility.id === 'slime') abilityDmgMult = 2 * effectScale;
        if (activeAbility.id === 'dragon') abilityRegenMult = 21 * effectScale;
        if (activeAbility.id === 'cat') abilityGoldMult = 3 * effectScale;
        if (activeAbility.id === 'wolf') abilityCritFlat = 0.5 * effectScale;
        if (activeAbility.id === 'turtle') abilityDmgTakenMult = Math.max(0.05, 0.2 / effectScale);
      }

      // Boss Mechanic Modifiers
      let critMult = 1;
      let regenMult = 1;
      let petDmgMult = 1;

      const currentBoss = enemiesRef.current.find(e => e.isBoss);
      if (currentBoss) {
        if (currentBoss.bossName === 'Desert Sphinx') critMult = 0.5;
        if (currentBoss.bossName === 'Frost Wyrm' && currentBoss.mana! < 5000) regenMult = 0;
        if (currentBoss.bossName === 'Void Herald') petDmgMult = 2;
      }

      return {
        damage: (((10 + (attackLv - 1) * 5 * Math.pow(1.1, attackLv / 10)) + petDamageBonus * petDmgMult) * abilityDmgMult),
        maxHp: 100 + (healthLv - 1) * 20 * Math.pow(1.05, healthLv / 10),
        regen: (((regenLv - 1) * 0.5) + petRegenBonus) * regenMult * abilityRegenMult,
        critChance: (Math.min(0.8, 0.05 + (critLv - 1) * 0.01) * critMult) + abilityCritFlat,
        goldMult: abilityGoldMult,
        dmgTakenMult: abilityDmgTakenMult
      };
    }, [attackLv, healthLv, regenLv, critLv, activePet, activeBossId, activeAbility]); // activeBossId triggers re-calc when boss appears/dies

  const getPetUpgradeCost = (pet: Pet) => {
    const base = pet.owned ? 200 : 500;
    const rMult = rarityMult(pet.rarity);
    if (!pet.owned) return Math.floor(base * rMult);
    return Math.floor(base * Math.pow(1.6, pet.level) * rMult);
  };

  const upgradeCosts = {
    attack: Math.floor(50 * Math.pow(1.15, attackLv - 1)),
    health: Math.floor(40 * Math.pow(1.12, healthLv - 1)),
    regen: Math.floor(30 * Math.pow(1.18, regenLv - 1)),
    crit: Math.floor(100 * Math.pow(1.2, critLv - 1))
  };

  // Spawning logic
  // --- Combat Logic ---
  const [isShaking, setIsShaking] = useState(false);
  const slashRef = useRef<{ x: number, y: number, life: number }[]>([]);
  const petActionRef = useRef({ type: '', timer: 0 });
  const petEffectsRef = useRef<{ x: number, y: number, life: number, type: 'poof' | 'shine' | 'regen' }[]>([]);

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 100);
  };

  const spawnEnemy = () => {
    // Check if we should spawn the region boss
    const isBossStage = stage === currentWorld.endStage;
    const isLastEnemyOfStage = enemiesKilled === 9;
    
    // Check if a boss is already alive to prevent multiple boss spawns
    const bossAlive = enemiesRef.current.some(e => e.isBoss);
    
    if (isBossStage && isLastEnemyOfStage && !bossAlive) {
      const boss = currentWorld.boss;
      const baseHp = 50 * Math.pow(1.2, stage - 1);
      const bossHp = baseHp * boss.hpMult;
      
    setBossAlert(boss.name);
    setActiveBossId(boss.name);
    setTimeout(() => setBossAlert(null), 3000);
      
      enemiesRef.current.push({
        x: 900,
        y: 0,
        hp: bossHp,
        maxHp: bossHp,
        state: 'running',
        color: '#fbbf24',
        isBoss: true,
        bossName: boss.name,
        mana: 0
      });
      return;
    }

    // Normal Enemy Spawning (Skip if boss stage and 9 kills - wait for boss)
    if (isBossStage && isLastEnemyOfStage) return;

    const enemyHp = 50 * Math.pow(1.2, stage - 1);
    const types: ('grunt' | 'brute' | 'ninja')[] = ['grunt', 'brute', 'ninja'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    enemiesRef.current.push({
      x: 800 + Math.random() * 100,
      y: 0,
      hp: enemyHp,
      maxHp: enemyHp,
      state: 'running',
      color: type === 'brute' ? '#ef4444' : type === 'ninja' ? '#a855f7' : '#f87171'
    });
  };

  const currentWorld = useMemo(() => {
    return WORLD_MAP.find(w => stage >= w.startStage && stage <= w.endStage) || WORLD_MAP[0];
  }, [stage]);

  const handleAttack = (enemyIndex: number) => {
    const isCrit = Math.random() < playerStats.critChance;
    const damage = isCrit ? playerStats.damage * 2 : playerStats.damage;
    const enemy = enemiesRef.current[enemyIndex];
    if (!enemy) return;

    const canvas = canvasRef.current;
    const currentGroundY = (canvas?.height || 400) * 0.65;
    
    enemy.hp -= damage;
    enemy.state = 'hurt';
    (enemy as any).flash = 5; // Flash for 5 frames

    // Bat Leech Effect
    if (activeAbility && activeAbility.id === 'bat') {
      const leechRate = 0.1 * (1 + (activeAbility.level - 1) * 0.2);
      const healAmt = damage * leechRate;
      playerRef.current.hp = Math.min(playerStats.maxHp, playerRef.current.hp + healAmt);
      petEffectsRef.current.push({ x: 120, y: currentGroundY - 70, life: 0.5, type: 'regen' });
    }
    
    // Impact Freeze (Hit-Stop)
    if (isCrit) {
      setHitStop(100); // 100ms freeze
      triggerShake();
    }

    if (activePet?.id === 'slime') {
      petActionRef.current = { type: 'slime_jump', timer: 15 };
      // Green "poof" at pet position
      petEffectsRef.current.push({ 
        x: 120 - 45, 
        y: currentGroundY - 70 - 45, 
        life: 1, 
        type: 'poof' 
      });
      
      // Extra green particles for slime
      for(let i = 0; i < 6; i++) {
        particlesRef.current.push({
          x: 120 - 45,
          y: currentGroundY - 110,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 1) * 8,
          life: 0.8,
          color: '#4ade80'
        });
      }
    }

    // Slash effect
    slashRef.current.push({ x: enemy.x, y: 150, life: 1 });
    
    // Add damage number
    damageNumbersRef.current.push({
      id: nextDamageId.current++,
      x: enemy.x + Math.random() * 40 - 20,
      y: 120 + Math.random() * 20 - 10,
      value: formatNumber(damage),
      isCrit,
      opacity: 1
    });

    // Particles
    const particleCount = isCrit ? 15 : 8;
    for(let i = 0; i < particleCount; i++) {
      particlesRef.current.push({
        x: enemy.x,
        y: 150,
        vx: (Math.random() - 0.5) * (isCrit ? 18 : 12),
        vy: (Math.random() - 0.8) * (isCrit ? 18 : 12),
        life: 1 + Math.random() * 0.5,
        color: isCrit ? '#fbbf24' : (Math.random() > 0.5 ? '#ffffff' : enemy.color)
      });
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'dead';
      
      // Calculate gold with pet bonus
      let goldBonus = 1;
      if (activePet && activePet.owned && activePet.type === 'gold') {
        const mult = rarityMult(activePet.rarity) * Math.pow(2, activePet.evolutionStage);
        goldBonus += (activePet.baseValue * activePet.level * mult);
        petActionRef.current = { type: 'gold_pulse', timer: 30 };
        // Shine effect on Neko
        petEffectsRef.current.push({ 
          x: 120 - 45, 
          y: currentGroundY - 70 - 45, 
          life: 1, 
          type: 'shine' 
        });
      }
      
      const bossRewardMult = enemy.isBoss ? 25 : 1;
      const reward = Math.floor(10 * Math.pow(1.15, stage - 1) * goldBonus * bossRewardMult * playerStats.goldMult);
      setGold(g => g + reward);
      
      // Bonus Gold Effect (Visual only if pet matches)
      if (activePet?.type === 'gold' && activePet.owned) {
          // No changes needed here, sparkle already added via petAction
      }

      if (enemy.isBoss) {
        setActiveBossId(null);
      }

      setEnemiesKilled(k => {
        const nextKills = k + 1;
        // Boss counts as the final kill of the stage anyway
        if (nextKills >= 10) {
          setStage(s => s + 1);
          return 0;
        }
        return nextKills;
      });
    }
  };

  const getPetAbilityUpgradeCost = (pet: Pet) => {
    const rMult = rarityMult(pet.rarity);
    return Math.floor(1000 * Math.pow(2.2, pet.abilityLevel - 1) * rMult);
  };

  const upgradePetAbility = (instanceId: string) => {
    const pet = pets.find(p => p.instanceId === instanceId);
    if (!pet) return;
    const cost = getPetAbilityUpgradeCost(pet);
    if (gold >= cost) {
      setGold(g => g - cost);
      setPets(prev => prev.map(p => 
        p.instanceId === instanceId ? { ...p, abilityLevel: p.abilityLevel + 1 } : p
      ));
    }
  };

  const triggerPetAbility = () => {
    if (!activePet) return;
    const catalogItem = PET_CATALOG.find(p => p.id === activePet.id);
    if (!catalogItem || !catalogItem.ability) return;

    const now = Date.now();
    const cooldownEnd = abilityCooldowns[activePet.instanceId] || 0;
    if (now < cooldownEnd) return;

    const { ability } = catalogItem;
    const cooldownReduction = Math.pow(0.85, activePet.abilityLevel - 1);
    const effectScale = 1 + (activePet.abilityLevel - 1) * 0.2;
    
    // Set Cooldown
    setAbilityCooldowns(prev => ({
      ...prev,
      [activePet.instanceId]: now + (ability.cooldown * cooldownReduction * 1000)
    }));

    // Trigger duration-based OR instant
    if (activePet.id === 'bat') petActionRef.current = { type: 'bat_spin', timer: 40 };
    if (activePet.id === 'turtle') petActionRef.current = { type: 'turtle_shell', timer: 40 };
    if (activePet.id === 'panda') petActionRef.current = { type: 'panda_meditate', timer: 60 };

    if (ability.duration > 0) {
      setActiveAbility({
        id: activePet.id,
        name: ability.name,
        endTime: now + (ability.duration * 1000),
        level: activePet.abilityLevel
      });
      
      // Clear after duration
      setTimeout(() => {
        setActiveAbility(prev => (prev?.id === activePet.id ? null : prev));
      }, ability.duration * 1000);
    } else {
      // Instant Abilities
      if (activePet.id === 'owl') {
        playerRef.current.hp = Math.min(playerStats.maxHp, playerRef.current.hp + (playerStats.maxHp * 0.5 * effectScale));
        petEffectsRef.current.push({ x: 100, y: 150, life: 1, type: 'regen' });
      } else if (activePet.id === 'pig') {
        const stageGold = Math.floor(100 * Math.pow(1.15, stage - 1) * effectScale);
        setGold(g => g + stageGold);
        petActionRef.current = { type: 'gold_pulse', timer: 30 };
      }
    }
  };

  const drawPet = (ctx: CanvasRenderingContext2D, px: number, py: number, pet: Pet, time: number) => {
    const x = px - 45;
    let y = py - 45 + Math.sin(time * 0.005) * 12;
    
    // Aura & Ability Effects
    const typeColor = TYPE_COLORS[pet.type] || '#ffffff';
    const isAbilityActive = activeAbility && activeAbility.id === pet.id;
    
    // Background Aura
    ctx.save();
    ctx.translate(x, y);
    
    // Default Pulse
    const pulse = 0.8 + Math.sin(time * 0.003) * 0.2;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * pulse);
    gradient.addColorStop(0, typeColor + '44'); // 40% opacity
    gradient.addColorStop(1, 'transparent');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, 35 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Active Ability Ring
    if (isAbilityActive) {
      ctx.rotate(time * 0.01);
      ctx.strokeStyle = typeColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.stroke();
      
      // Outer Glow
      ctx.shadowBlur = 15;
      ctx.shadowColor = typeColor;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    ctx.restore();

    // Animation overrides
    let scaleX = 1;
    let scaleY = 1;

    if (petActionRef.current.timer > 0) {
      if (petActionRef.current.type === 'slime_jump' && pet.id === 'slime') {
        scaleY = 0.6 + (petActionRef.current.timer / 15) * 0.4;
        scaleX = 1.4 - (petActionRef.current.timer / 15) * 0.4;
      }
      if (petActionRef.current.type === 'bat_spin' && pet.id === 'bat') {
          ctx.rotate((petActionRef.current.timer / 40) * Math.PI * 4);
      }
      if (petActionRef.current.type === 'turtle_shell' && pet.id === 'turtle') {
          scaleX = scaleY = 1.3 - (Math.abs(20 - petActionRef.current.timer) / 20) * 0.3;
      }
      if (petActionRef.current.type === 'panda_meditate' && pet.id === 'panda') {
          y -= (Math.sin(petActionRef.current.timer * 0.2) * 15);
      }
      petActionRef.current.timer--;
    }
    
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-x, -y);

    if (pet.id === 'slime') {
      const stageScale = 1 + pet.evolutionStage * 0.4;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      ctx.fillStyle = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#22c55e';
      if (pet.rarity === 'legendary' || pet.rarity === 'epic') {
        ctx.shadowBlur = 15;
        ctx.shadowColor = ctx.fillStyle;
      }
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Slime Aura/Detail if evolved
      if (pet.evolutionStage > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y - 5, 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Eyes
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(x - 4, y - 2, 2.5, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pet.id === 'dragon') {
      const stageScale = 1 + pet.evolutionStage * 0.5;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      // Glow for dragon
      const dColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#ef4444';
      ctx.shadowBlur = 10;
      ctx.shadowColor = dColor;
      ctx.fillStyle = dColor;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 8);
      ctx.lineTo(x + 12, y + 8);
      ctx.lineTo(x, y - 12);
      ctx.closePath();
      ctx.fill();
      
      // Horns if evolved
      if (pet.evolutionStage > 0) {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.moveTo(x - 4, y - 8); ctx.lineTo(x - 8, y - 18); ctx.lineTo(x + 2, y - 10);
        ctx.moveTo(x + 4, y - 8); ctx.lineTo(x + 8, y - 18); ctx.lineTo(x - 2, y - 10);
        ctx.fill();
      }

      // Wings
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 2 + pet.evolutionStage;
      ctx.beginPath();
      ctx.moveTo(x - 8, y); ctx.lineTo(x - (20 + pet.evolutionStage * 10), y - (10 + pet.evolutionStage * 5));
      ctx.moveTo(x + 8, y); ctx.lineTo(x + (20 + pet.evolutionStage * 10), y - (10 + pet.evolutionStage * 5));
      ctx.stroke();
    } else if (pet.id === 'cat') {
      const stageScale = 1 + pet.evolutionStage * 0.3;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const cColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#f59e0b';
      if (petActionRef.current.type === 'gold_pulse' && petActionRef.current.timer > 0) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#fbbf24';
      } else if (pet.rarity === 'legendary') {
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#fbbf24';
      }
      ctx.fillStyle = cColor;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      // Ears
      ctx.beginPath();
      ctx.moveTo(x - 11, y - 7); ctx.lineTo(x - 16, y - 21); ctx.lineTo(x - 3, y - 9);
      ctx.moveTo(x + 11, y - 7); ctx.lineTo(x + 16, y - 21); ctx.lineTo(x + 3, y - 9);
      ctx.fill();
    } else if (pet.id === 'wolf') {
      const stageScale = 1 + pet.evolutionStage * 0.4;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const wColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#71717a';
      ctx.fillStyle = wColor;
      // Head
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x + 12, y);
      ctx.lineTo(x + 5, y - 10);
      ctx.lineTo(x - 5, y - 10);
      ctx.fill();
      // Snout
      ctx.beginPath();
      ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 6);
      ctx.fill();
      // Ears
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 8); ctx.lineTo(x - 14, y - 18); ctx.lineTo(x - 6, y - 8);
      ctx.moveTo(x + 10, y - 8); ctx.lineTo(x + 14, y - 18); ctx.lineTo(x + 6, y - 8);
      ctx.fill();
      
      if (pet.evolutionStage > 1) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x - 5, y - 4, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (pet.id === 'owl') {
      const stageScale = 1 + pet.evolutionStage * 0.35;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const oColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#6366f1';
      ctx.fillStyle = oColor;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      // Tufts
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 8); ctx.lineTo(x - 18, y - 16); ctx.lineTo(x - 6, y - 12);
      ctx.moveTo(x + 12, y - 8); ctx.lineTo(x + 18, y - 16); ctx.lineTo(x + 6, y - 12);
      ctx.fill();
      // Eyes
      ctx.fillStyle = 'white';
      ctx.beginPath(); ctx.arc(x - 5, y - 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 5, y - 2, 4, 0, Math.PI * 2); ctx.fill();
      
      if (pet.evolutionStage > 0) {
        ctx.strokeStyle = 'gold';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (pet.id === 'pig') {
      const stageScale = 1 + pet.evolutionStage * 0.3;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const pColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#f472b6';
      ctx.fillStyle = pColor;
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // Snout
      ctx.fillStyle = '#db2777';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      
      if (pet.evolutionStage > 0) {
        ctx.fillStyle = 'gold';
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 15); ctx.lineTo(x, y - 25); ctx.lineTo(x + 8, y - 15);
        ctx.fill();
      }
    } else if (pet.id === 'bat') {
      const stageScale = 1 + pet.evolutionStage * 0.4;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const bColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#3f3f46';
      ctx.fillStyle = bColor;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      // Wings
      ctx.beginPath();
      const wingOpen = Math.sin(time * 0.015) * 15;
      ctx.moveTo(x - 5, y); ctx.lineTo(x - 20, y - wingOpen); ctx.lineTo(x - 5, y + 5);
      ctx.moveTo(x + 5, y); ctx.lineTo(x + 20, y - wingOpen); ctx.lineTo(x + 5, y + 5);
      ctx.fill();
    } else if (pet.id === 'turtle') {
      const stageScale = 1 + pet.evolutionStage * 0.3;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      const tColor = pet.rarity === 'legendary' ? '#fbbf24' : pet.rarity === 'epic' ? '#a855f7' : '#166534';
      ctx.fillStyle = tColor;
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shell pattern
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.stroke();
    } else if (pet.id === 'panda') {
      const stageScale = 1 + pet.evolutionStage * 0.45;
      ctx.translate(x, y);
      ctx.scale(stageScale, stageScale);
      ctx.translate(-x, -y);

      ctx.fillStyle = 'white';
      ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181b';
      // Ears
      ctx.beginPath(); ctx.arc(x - 10, y - 10, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 10, y - 10, 5, 0, Math.PI * 2); ctx.fill();
      // Eyes
      ctx.beginPath(); ctx.arc(x - 5, y - 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 5, y - 2, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Shared Ascension Effects
    if (pet.evolutionStage >= 2) {
      ctx.strokeStyle = 'rgba(251, 191, 36, ' + (0.3 + Math.sin(time * 0.01) * 0.2) + ')';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x, y, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Halo-like ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.ellipse(x, y - 20, 15, 5, time * 0.001, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawKnight = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string, state: string, time: number, isBoss: boolean = false) => {
    ctx.save();
    
    // Scaling for bosses
    const scale = isBoss ? 2.5 : 1;
    ctx.translate(x, ctx.canvas.height * 0.65);
    ctx.scale(scale, scale);
    ctx.translate(-x, -(ctx.canvas.height * 0.65));

    // Animation offsets
    let legOffset = 0;
    let armOffset = 0;
    let bob = 0;
    let capeSwing = 0;

    const isEnemy = color !== '#ffffff';
    const primaryColor = isBoss ? '#fbbf24' : (isEnemy ? color : '#334155');
    const accentColor = isEnemy ? '#000000' : '#fbbf24';

    if (state === 'running') {
      const speed = isEnemy ? 0.012 : 0.015;
      legOffset = Math.sin(time * speed) * 20;
      armOffset = Math.sin(time * speed) * 15;
      bob = Math.abs(Math.sin(time * speed)) * 6;
      capeSwing = Math.sin(time * speed) * 10;
    } else if (state === 'attacking') {
      armOffset = Math.sin(time * 0.04) * 45;
      bob = Math.abs(Math.sin(time * 0.04)) * 4;
      capeSwing = 15;
    } else if (state === 'idle') {
      bob = Math.sin(time * 0.002) * 3;
      capeSwing = Math.sin(time * 0.002) * 5;
    }

    const groundY = ctx.canvas.height * 0.65;
    const baseY = groundY - 70 - bob;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + 5, 35, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glow for bosses
    if (isBoss) {
      ctx.shadowBlur = 40;
      ctx.shadowColor = primaryColor;
    }

    // 1. BACK CAPE (For Player & Boss)
    if (!isEnemy || isBoss) {
      ctx.fillStyle = isBoss ? '#7f1d1d' : '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(x - 5, baseY + 10);
      ctx.quadraticCurveTo(x - 30 - capeSwing, baseY + 40, x - 15 - capeSwing, baseY + 80);
      ctx.lineTo(x + 10, baseY + 80);
      ctx.lineTo(x + 5, baseY + 10);
      ctx.fill();
    }

    // 2. LEGS (Armored)
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    
    // Left Leg
    ctx.beginPath();
    ctx.moveTo(x - 5, baseY + 40);
    ctx.lineTo(x - 15 - legOffset, groundY);
    ctx.stroke();
    // Right Leg
    ctx.beginPath();
    ctx.moveTo(x + 5, baseY + 40);
    ctx.lineTo(x + 15 + legOffset, groundY);
    ctx.stroke();

    // 3. TORSO (Breastplate)
    const armorGrad = ctx.createLinearGradient(x - 18, baseY, x + 18, baseY + 45);
    armorGrad.addColorStop(0, primaryColor);
    armorGrad.addColorStop(0.5, '#475569');
    armorGrad.addColorStop(1, primaryColor);
    
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    ctx.roundRect(x - 20, baseY + 5, 40, 42, [10, 10, 4, 4]);
    ctx.fill();
    
    // Chest Plate Segments
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 20, baseY + 20); ctx.lineTo(x + 20, baseY + 20);
    ctx.moveTo(x - 20, baseY + 32); ctx.lineTo(x + 20, baseY + 32);
    ctx.stroke();

    // Chest Detail (Lion Emblem)
    if (!isEnemy) {
      ctx.fillStyle = accentColor;
      ctx.shadowBlur = 4;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, baseY + 12);
      ctx.lineTo(x + 6, baseY + 20);
      ctx.lineTo(x, baseY + 28);
      ctx.lineTo(x - 6, baseY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // 4. SHOULDERS (Large Pauldrons)
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    ctx.arc(x - 20, baseY + 10, 12, 0, Math.PI * 2);
    ctx.arc(x + 20, baseY + 10, 12, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = isEnemy ? 'rgba(0,0,0,0.2)' : accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 5. HEAD (Knight Helmet)
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    ctx.arc(x, baseY - 18, 18, 0, Math.PI * 2);
    ctx.fill();
    
    // Helmet Plume
    if (!isEnemy) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(x, baseY - 35);
      ctx.quadraticCurveTo(x - 20, baseY - 50, x - 30, baseY - 30);
      ctx.fill();
    }

    // Visor
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(x - 12, baseY - 22, 24, 6, 2);
    ctx.fill();

    // 6. ARMS
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 8;
    // Left Arm (Holding Shield if player)
    ctx.beginPath();
    ctx.moveTo(x - 18, baseY + 10);
    ctx.lineTo(x - 25 - (state === 'running' ? -armOffset : armOffset), baseY + 35);
    ctx.stroke();

    // Right Arm (Holding Sword)
    ctx.beginPath();
    ctx.moveTo(x + 18, baseY + 10);
    ctx.lineTo(x + 25 + armOffset, baseY + 35);
    ctx.stroke();

    // 7. SHIELD (For Player)
    if (!isEnemy) {
      ctx.save();
      ctx.translate(x - 30, baseY + 40);
      ctx.rotate(-0.2);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-15, -20);
      ctx.lineTo(15, -20);
      ctx.lineTo(15, 10);
      ctx.lineTo(0, 25);
      ctx.lineTo(-15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Shield Detail
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. SWORD
    if (!isEnemy || color === '#ffffff') {
      const swordAngle = state === 'attacking' ? Math.sin(time * 0.04) * 1.5 : -0.5;
      ctx.save();
      ctx.translate(x + 25 + armOffset, baseY + 35);
      ctx.rotate(swordAngle);
      
      // Hilt
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();

      // Blade Glow
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.3)';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(75, 0); ctx.stroke();

      // Blade
      ctx.strokeStyle = '#e5e7eb'; 
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(70, 0); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(70, -1); ctx.stroke();

      ctx.restore();
    } else if (isEnemy) {
        // Simple enemy weapon
        ctx.save();
        ctx.translate(x - 20, baseY + 30);
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, 10); ctx.stroke();
        ctx.restore();
    }

    ctx.restore();
  };

  // --- Game Loop ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dustParticles: {x: number, y: number, s: number, v: number}[] = [];
    for(let i = 0; i < 30; i++) {
       dustParticles.push({
         x: Math.random() * 1000,
         y: Math.random() * 500,
         s: Math.random() * 2 + 1,
         v: Math.random() * 0.5 + 0.2
       });
    }

    const loop = (time: number) => {
      const dt = time - lastUpdateRef.current;
      lastUpdateRef.current = time;

      if (hitStop > 0) {
        setHitStop(h => Math.max(0, h - dt));
        requestRef.current = requestAnimationFrame(loop);
        return;
      }

      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;

      const currentGroundY = canvas.height * 0.65;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // --- Background Layers (Parallax) ---
      
      // 1. Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, currentGroundY);
      skyGrad.addColorStop(0, '#020617');
      skyGrad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stars
      ctx.fillStyle = 'white';
      for(let i = 0; i < 40; i++) {
        const x = (Math.sin(i * 123) * 0.5 + 0.5) * canvas.width;
        const y = (Math.cos(i * 456) * 0.5 + 0.5) * currentGroundY;
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;

      // 2. Far Peaks
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      const peaksOffset = (time * 0.012) % 800;
      for(let x = -peaksOffset; x < canvas.width + 800; x += 400) {
        ctx.moveTo(x, currentGroundY);
        ctx.lineTo(x + 200, currentGroundY - 180);
        ctx.lineTo(x + 400, currentGroundY);
      }
      ctx.fill();

      // 3. Middle Hills
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      const hillOffset = (time * 0.035) % 400;
      for(let x = -hillOffset; x < canvas.width + 400; x += 200) {
        ctx.moveTo(x, currentGroundY);
        ctx.quadraticCurveTo(x + 100, currentGroundY - 100, x + 200, currentGroundY);
      }
      ctx.fill();

      // Ground
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, currentGroundY, canvas.width, canvas.height - currentGroundY);
      
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, currentGroundY);
      ctx.lineTo(canvas.width, currentGroundY);
      ctx.stroke();

      // Dust Motes
      dustParticles.forEach(p => {
        p.x -= p.v;
        if (p.x < -10) p.x = canvas.width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Screen Shake
      if (isShaking) {
        ctx.translate((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
      }

      // Update Player
      playerRef.current.maxHp = playerStats.maxHp;
      playerRef.current.hp = Math.min(playerRef.current.maxHp, playerRef.current.hp + (playerStats.regen * dt / 1000));

      // Pet Passive Effects (Drake Regen Pulse)
      if (activePet?.id === 'dragon' && Math.floor(time / 2000) > Math.floor((time - dt) / 2000)) {
        petEffectsRef.current.push({ 
          x: 120, 
          y: currentGroundY - 30, 
          life: 1, 
          type: 'regen' 
        });
      }

      // Spawning
      if (time - lastSpawnTime.current > 2500 && enemiesRef.current.length < 4) {
        spawnEnemy();
        lastSpawnTime.current = time;
      }

      // Update & Draw Enemies
      enemiesRef.current = enemiesRef.current.filter(e => e.state !== 'dead');
       enemiesRef.current.forEach((enemy, i) => {
        const enemyObj = enemy as any;
        if (enemyObj.flash && enemyObj.flash > 0) enemyObj.flash--;

        if (enemy.x > 220) {
          enemy.x -= 3;
          enemy.state = 'running';
        } else {
          enemy.state = 'attacking';
          if (Math.random() < 0.08) {
            handleAttack(i);
            playerRef.current.state = 'attacking';
          }
        }
        
        ctx.save();
        if (enemyObj.flash && enemyObj.flash > 0) {
          ctx.filter = 'brightness(3) contrast(1.2)';
        }
        drawKnight(ctx, enemy.x, 0, enemy.color, enemy.state, time, enemy.isBoss);
        ctx.restore();

        // Boss Mechanics
        if (enemy.isBoss) {
          enemy.mana = (enemy.mana || 0) + dt;
          
          // Specific Boss Mechanic Timers
          const worldBoss = currentWorld.boss;
          if (worldBoss.name === 'Elder Treant' && enemy.mana > 10000) {
            enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * 0.05);
            enemy.mana = 0;
            damageNumbersRef.current.push({
              id: nextDamageId.current++,
              x: enemy.x, y: 100, value: 'HEAL', isCrit: false, opacity: 1
            });
          }
          if (worldBoss.name === 'Frost Wyrm' && enemy.mana > 15000) {
             // Effect implemented via regen penalty in playerStats calculation below
             enemy.mana = 0;
          }
          if (worldBoss.name === 'Flame Demon' && enemy.mana > 8000) {
            playerRef.current.hp -= (playerRef.current.maxHp * 0.1 * playerStats.dmgTakenMult);
             triggerShake();
             damageNumbersRef.current.push({
               id: nextDamageId.current++,
               x: 120, y: 150, value: 'BURN', isCrit: true, opacity: 1
             });
             enemy.mana = 0;
          }
        }
        
        // Enemy HP Bar (Only for non-bosses, bosses get a big bar)
        if (!enemy.isBoss) {
          const barW = 55;
          ctx.fillStyle = '#450a0a';
          ctx.fillRect(enemy.x - barW/2, currentGroundY - 170, barW, 8);
          ctx.fillStyle = enemy.color;
          ctx.fillRect(enemy.x - barW/2, currentGroundY - 170, barW * (enemy.hp / enemy.maxHp), 8);
        }
      });

      // Draw Player
      if (playerRef.current.state === 'attacking' && Math.random() < 0.15) {
        playerRef.current.state = 'idle';
      }
      const playerX = 120;
      const playerY = currentGroundY - 70;
      drawKnight(ctx, playerX, 0, '#ffffff', playerRef.current.state, time);
      
      // Draw Pet
      if (activePet && activePet.owned) {
        drawPet(ctx, playerX, playerY, activePet, time);
      }

      // Draw Pet Effects
      petEffectsRef.current.forEach(pe => {
        ctx.save();
        ctx.globalAlpha = pe.life;
        if (pe.type === 'poof') {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(pe.x, pe.y, 25 * (1 - pe.life + 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else if (pe.type === 'shine') {
          ctx.fillStyle = '#fbbf24';
          ctx.shadowBlur = 20;
          ctx.shadowColor = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(pe.x, pe.y - 20);
          ctx.lineTo(pe.x + 20, pe.y);
          ctx.lineTo(pe.x, pe.y + 20);
          ctx.lineTo(pe.x - 20, pe.y);
          ctx.fill();
        } else if (pe.type === 'regen') {
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pe.x, pe.y, 10 + (1 - pe.life) * 50, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        pe.life -= 0.05;
      });
      petEffectsRef.current = petEffectsRef.current.filter(pe => pe.life > 0);
      
      // Player HP Bar
      const pBarW = 70;
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(90, currentGroundY - 170, pBarW, 8);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(90, currentGroundY - 170, pBarW * (playerRef.current.hp / playerRef.current.maxHp), 8);

      // Slashes
      slashRef.current.forEach(s => {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${s.life})`;
        ctx.lineWidth = 15 * s.life;
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'white';
        ctx.beginPath();
        const offset = (1 - s.life) * 30;
        ctx.moveTo(s.x - 40 - offset, currentGroundY - 100 - 20 - offset);
        ctx.lineTo(s.x + 40 + offset, currentGroundY - 100 + 20 + offset);
        ctx.stroke();
        ctx.restore();
        s.life -= 0.1;
      });
      slashRef.current = slashRef.current.filter(s => s.life > 0);

      // Damage Numbers
      damageNumbersRef.current.forEach((dn) => {
        dn.y -= 2.2;
        dn.opacity -= 0.02;
        ctx.fillStyle = dn.isCrit ? `rgba(251, 191, 36, ${dn.opacity})` : `rgba(255, 255, 255, ${dn.opacity})`;
        ctx.font = `${dn.isCrit ? '900 26px' : '700 20px'} 'Space Grotesk'`;
        ctx.textAlign = 'center';
        ctx.fillText(dn.value, dn.x, dn.y);
      });
      damageNumbersRef.current = damageNumbersRef.current.filter(dn => dn.opacity > 0);

      // Particles
      particlesRef.current.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.6;
        p.life -= 0.03;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillRect(p.x, p.y, 4, 4);
      });
      ctx.globalAlpha = 1;
      particlesRef.current = particlesRef.current.filter(p => p.life > 0);

      requestRef.current = requestAnimationFrame(loop);
    };

    requestRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(requestRef.current);
  }, [stage, playerStats]);

  // --- UI Handlers ---
  const buyUpgrade = (type: 'attack' | 'health' | 'regen' | 'crit') => {
    const cost = upgradeCosts[type];
    if (gold >= cost) {
      setGold(g => g - cost);
      if (type === 'attack') setAttackLv(l => l + 1);
      if (type === 'health') setHealthLv(l => l + 1);
      if (type === 'regen') setRegenLv(l => l + 1);
      if (type === 'crit') setCritLv(l => l + 1);
    }
  };

  const buyUpgradePet = (instanceId: string) => {
    const petIdx = pets.findIndex(p => p.instanceId === instanceId);
    if (petIdx === -1) return;
    
    const pet = pets[petIdx];
    const cost = getPetUpgradeCost(pet);
    
    if (gold >= cost) {
      setGold(g => g - cost);
      const newPets = [...pets];
      newPets[petIdx] = {
        ...pet,
        owned: true,
        level: pet.level + 1
      };
      setPets(newPets);
      if (activePetId === null) setActivePetId(instanceId);
    }
  };

  const buyEvolvePet = (instanceId: string) => {
    const petIdx = pets.findIndex(p => p.instanceId === instanceId);
    if (petIdx === -1) return;
    
    const pet = pets[petIdx];
    const cost = (pet.evolutionStage + 1) * 5000;
    
    if (gold >= cost && pet.level >= 10) {
      setGold(g => g - cost);
      const newPets = [...pets];
      newPets[petIdx] = {
        ...pet,
        evolutionStage: pet.evolutionStage + 1,
      };
      setPets(newPets);

      // Sparkle effect
      const canvas = canvasRef.current;
      const groundY = (canvas?.height || 400) * 0.65;
      petEffectsRef.current.push({ 
        x: 120 - 45, 
        y: groundY - 70 - 45, 
        life: 1, 
        type: 'shine' 
      });
    }
  };

  const selectPet = (instanceId: string) => {
    const pet = pets.find(p => p.instanceId === instanceId);
    if (pet && pet.owned) {
      setActivePetId(instanceId);
    }
  };

  const summonPet = () => {
    const cost = 2000;
    if (gold >= cost) {
      setGold(g => g - cost);
      setIsSummoning(true);
      
      const rand = Math.random();
      let rarity: Rarity = 'common';
      if (rand < 0.05) rarity = 'legendary';
      else if (rand < 0.15) rarity = 'epic';
      else if (rand < 0.40) rarity = 'rare';

      const type = PET_CATALOG[Math.floor(Math.random() * PET_CATALOG.length)];
      const isNew = !pets.some(p => p.id === type.id && p.owned);
      
      const newPet: Pet = {
        id: type.id,
        name: type.name,
        emoji: type.emoji,
        instanceId: `p-${Date.now()}`,
        level: 1,
        abilityLevel: 1,
        evolutionStage: 0,
        owned: true,
        rarity,
        type: type.type,
        baseValue: type.baseValue
      };

      setTimeout(() => {
        setSummonResult({ ...newPet, isNew });
        setIsSummoning(false);
        setPets(prev => [...prev, newPet]);
        setActivePetId(newPet.instanceId);
      }, 1500);
    }
  };

  if (isInitialLoad) {
    return (
      <div className="h-screen bg-black flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full mb-6 shadow-[0_0_15px_rgba(234,179,8,0.3)]"
        />
        <h2 className="text-white font-black uppercase text-xl italic tracking-tighter mb-2">Syncing Data</h2>
        <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] animate-pulse">Establishing Cloud Link...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-black overflow-hidden font-sans select-none">
      {/* Header */}
      <div className="bg-zinc-900 border-b border-zinc-800 p-3 flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="bg-yellow-500 p-1.5 rounded-lg">
            <Swords className="text-black w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-display font-black tracking-tight text-white uppercase italic leading-none">
              {user.displayName?.split(' ')[0] || 'Warrior'}'s RPG
            </h1>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`text-[8px] px-1 py-0.5 rounded font-bold uppercase ${currentWorld.bgColor} text-black`}>{currentWorld.name}</span>
              <span className="text-[8px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-400 font-bold uppercase">Stage {stage}</span>
              <div className="flex gap-0.5">
                {[...Array(10)].map((_, i) => (
                  <div key={i} className={`w-2 h-0.5 rounded-full ${i < enemiesKilled ? 'bg-yellow-500 shadow-[0_0_4px_yellow]' : 'bg-zinc-800'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-zinc-800/50 px-2.5 py-1 rounded-full border border-zinc-700">
          <Coins className="text-yellow-500 w-3.5 h-3.5" />
          <span className="font-display font-black text-yellow-500 text-sm tabular-nums">{formatNumber(gold)}</span>
        </div>
      </div>

      {/* Boss Health Bar */}
      <AnimatePresence>
        {activeBossId && (
          <motion.div 
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 w-full max-w-sm px-6 z-30"
          >
            <div className="bg-black/80 border-2 border-red-500 rounded-2xl p-3 backdrop-blur-xl shadow-2xl shadow-red-500/20">
              <div className="flex justify-between items-end mb-2">
                <div>
                  <h4 className="text-red-500 font-black italic uppercase text-xs tracking-[0.2em]">Boss Battle</h4>
                  <h3 className="text-white font-black uppercase italic text-lg leading-none">{activeBossId}</h3>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">{currentWorld.boss?.mechanic}</span>
                </div>
              </div>
              <div className="h-3 bg-red-950 rounded-full overflow-hidden border border-red-500/30">
                {(() => {
                  const boss = enemiesRef.current.find(e => e.isBoss);
                  const hpPercent = boss ? (boss.hp / boss.maxHp) * 100 : 0;
                  return (
                    <motion.div 
                      key={activeBossId}
                      initial={{ width: 0 }}
                      animate={{ width: `${hpPercent}%` }}
                      className="h-full bg-gradient-to-r from-orange-600 via-red-600 to-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]"
                    />
                  );
                })()}
              </div>
              <p className="mt-2 text-zinc-500 text-[8px] font-bold uppercase tracking-tight text-center">
                Mechanic: {currentWorld.boss?.description}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Boss Alert Overlay */}
      <AnimatePresence>
        {bossAlert && (
          <motion.div 
            initial={{ scale: 2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center z-50 pointer-events-none bg-red-950/20 backdrop-blur-sm"
          >
            <motion.div 
              animate={{ x: [-5, 5, -5] }}
              transition={{ repeat: Infinity, duration: 0.1 }}
              className="px-8 py-4 bg-red-600 text-black font-black italic text-4xl uppercase tracking-tighter skew-x-[-12deg] shadow-[0_0_50px_rgba(239,68,68,0.8)]"
            >
              WARNING: Boss Detected!
            </motion.div>
            <h2 className="mt-6 text-white font-black text-2xl uppercase italic tracking-widest">{bossAlert}</h2>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Canvas Overlay Area */}
      <div className={`relative flex-1 bg-zinc-950 overflow-hidden transition-all duration-700 ${activeBossId === 'Void Herald' ? 'invert hue-rotate-180 brightness-110' : ''}`}>
        <canvas 
          ref={canvasRef} 
          className="w-full h-full"
        />
        
        {/* Floating Combat Info */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex gap-3 pointer-events-none">
          <div className="bg-black/60 backdrop-blur-sm border border-zinc-800 px-3 py-1.5 rounded-lg flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">Defending</span>
          </div>
          <div className="bg-black/60 backdrop-blur-sm border border-zinc-800 px-3 py-1.5 rounded-lg flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-yellow-400" />
            <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">Auto</span>
          </div>
        </div>

        {/* Damage Stats Overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end pointer-events-none">
          <div className="bg-black/40 px-2 py-1.5 rounded-lg backdrop-blur-sm border border-white/5">
            <div className="text-[8px] text-zinc-500 uppercase font-bold tracking-widest mb-0.5 whitespace-nowrap">Dps Estimate</div>
            <div className="text-sm font-display font-black text-white leading-none">
              {formatNumber(playerStats.damage * (1 + playerStats.critChance))}
            </div>
          </div>

          {/* Pet Ability Button */}
          {activePet && (
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={triggerPetAbility}
              disabled={Date.now() < (abilityCooldowns[activePet.instanceId] || 0)}
              style={activeAbility && activeAbility.id === activePet.id ? { 
                borderColor: TYPE_COLORS[activePet.type],
                boxShadow: `0 0 25px ${TYPE_COLORS[activePet.type]}66` 
              } : {}}
              className={`pointer-events-auto h-14 w-14 rounded-2xl border-2 flex flex-col items-center justify-center transition-all relative overflow-hidden ${
                activeAbility && activeAbility.id === activePet.id
                  ? 'bg-zinc-900 shadow-lg'
                  : Date.now() < (abilityCooldowns[activePet.instanceId] || 0) 
                    ? 'bg-zinc-950 border-zinc-900 opacity-60' 
                    : 'bg-zinc-900 border-zinc-800 hover:border-indigo-500/50'
              }`}
            >
              {/* Progress bar for active state */}
              {activeAbility && activeAbility.id === activePet.id && (
                <motion.div 
                  initial={{ height: '0%' }}
                  animate={{ height: '100%' }}
                  transition={{ duration: (activeAbility.endTime - Date.now()) / 1000, ease: 'linear' }}
                  style={{ backgroundColor: TYPE_COLORS[activePet.type] + '33' }}
                  className="absolute inset-x-0 bottom-0 pointer-events-none" 
                />
              )}

              <span className={`text-2xl relative z-10 ${activeAbility && activeAbility.id === activePet.id ? 'animate-bounce' : ''}`}>{activePet.emoji}</span>
              <span 
                style={activeAbility && activeAbility.id === activePet.id ? { color: TYPE_COLORS[activePet.type] } : {}}
                className={`text-[7px] font-black uppercase relative z-10 transition-colors ${activeAbility && activeAbility.id === activePet.id ? '' : 'text-white/40'}`}
              >
                {PET_CATALOG.find(p => p.id === activePet.id)?.ability?.name.split(' ')[0] || 'SKILL'}
              </span>

              {/* CD Text */}
              {Date.now() < (abilityCooldowns[activePet.instanceId] || 0) && (
                <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-20">
                  <span className="text-white font-black text-xs font-mono">
                    {Math.ceil(((abilityCooldowns[activePet.instanceId] || 0) - Date.now()) / 1000)}
                  </span>
                </div>
              )}
            </motion.button>
          )}
        </div>
      </div>

      {/* Upgrade/Pet Dashboard */}
      <div className="bg-zinc-900 px-3 py-2 border-t border-zinc-800">
        <div className="max-w-lg mx-auto h-[170px] overflow-y-auto hide-scrollbar">
          {activeTab === 'hero' && (
            <div className="grid grid-cols-2 gap-2">
              {/* Attack Card */}
              <UpgradeButton 
                icon={<Swords className="w-4 h-4 text-zinc-950" />}
                color="bg-green-500"
                label="Attack"
                level={attackLv}
                value={formatNumber(playerStats.damage)}
                cost={upgradeCosts.attack}
                canAfford={gold >= upgradeCosts.attack}
                onClick={() => buyUpgrade('attack')}
              />

              {/* Health Card */}
              <UpgradeButton 
                icon={<Heart className="w-4 h-4 text-zinc-950" />}
                color="bg-red-500"
                label="Health"
                level={healthLv}
                value={formatNumber(playerStats.maxHp)}
                cost={upgradeCosts.health}
                canAfford={gold >= upgradeCosts.health}
                onClick={() => buyUpgrade('health')}
              />

              {/* Regen Card */}
              <UpgradeButton 
                icon={<Activity className="w-4 h-4 text-zinc-950" />}
                color="bg-orange-500"
                label="Regen"
                level={regenLv}
                value={`${playerStats.regen.toFixed(1)}/s`}
                cost={upgradeCosts.regen}
                canAfford={gold >= upgradeCosts.regen}
                onClick={() => buyUpgrade('regen')}
              />

              {/* Crit Card */}
              <UpgradeButton 
                icon={<Target className="w-4 h-4 text-zinc-950" />}
                color="bg-yellow-500"
                label="Crit %"
                level={critLv}
                value={`${Math.floor(playerStats.critChance * 100)}%`}
                cost={upgradeCosts.crit}
                canAfford={gold >= upgradeCosts.crit}
                onClick={() => buyUpgrade('crit')}
              />
            </div>
          )}

          {activeTab === 'pet' && (
            <PetTab 
              pets={pets} 
              gold={gold} 
              activePetId={activePetId} 
              summonPet={summonPet} 
              isSummoning={isSummoning} 
              summonResult={summonResult} 
              setSummonResult={setSummonResult} 
              selectPet={selectPet} 
              buyUpgradePet={buyUpgradePet} 
              setEvolvingPetId={setEvolvingPetId} 
              rarityColor={rarityColor} 
              rarityMult={rarityMult} 
              getPetUpgradeCost={getPetUpgradeCost} 
              activeAbility={activeAbility}
              abilityCooldowns={abilityCooldowns}
              upgradePetAbility={upgradePetAbility}
              getPetAbilityUpgradeCost={getPetAbilityUpgradeCost}
            />
          )}

          {activeTab === 'map' && (
            <WorldMapTab stage={stage} />
          )}

          {activeTab === 'gallery' && (
            <GalleryTab 
              galleryPets={galleryPets} 
              selectedGalleryPetId={selectedGalleryPetId} 
              setSelectedGalleryPetId={setSelectedGalleryPetId} 
              rarityColor={rarityColor} 
            />
          )}
        </div>
      </div>

      {/* Mobile Navigation Footer */}
      <div className="bg-zinc-950 px-1 py-1.5 border-t border-zinc-900 flex justify-around items-center">
        <NavIcon icon={<UserIcon />} label="Hero" active={activeTab === 'hero'} onClick={() => setActiveTab('hero')} />
        <NavIcon icon={<PawPrint />} label="Pet" active={activeTab === 'pet'} onClick={() => setActiveTab('pet')} />
        <NavIcon icon={<BookOpen />} label="Gallery" active={activeTab === 'gallery'} onClick={() => setActiveTab('gallery')} />
        <NavIcon icon={<MapIcon />} label="Map" active={activeTab === 'map'} onClick={() => setActiveTab('map')} />
        <NavIcon icon={<LogOut />} label="Logout" onClick={logout} />
      </div>

      {/* Evolution Chamber Modal */}
      <AnimatePresence>
        {evolvingPetId && (
          <EvolutionModal 
            pet={pets.find(p => p.instanceId === evolvingPetId)!}
            gold={gold}
            onClose={() => setEvolvingPetId(null)}
            onEvolve={() => {
              buyEvolvePet(evolvingPetId);
              setEvolvingPetId(null);
            }}
            rarityColor={rarityColor}
          />
        )}
      </AnimatePresence>

      {/* Popups overlay */}
      <AnimatePresence>
        {isSummoning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 z-50 flex flex-col items-center justify-center rounded-2xl backdrop-blur-xl transition-all"
          >
            <div className="relative w-48 h-48 flex items-center justify-center">
              {/* Outer Rings */}
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
                className="absolute inset-0 border-4 border-dashed border-indigo-500/30 rounded-full" 
              />
              <motion.div 
                animate={{ rotate: -360 }}
                transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
                className="absolute inset-4 border-2 border-indigo-500/20 rounded-full" 
              />
              
              {/* Inner Focus */}
              <motion.div 
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="w-16 h-16 bg-indigo-600/20 rounded-full flex items-center justify-center border border-indigo-500/50 shadow-[0_0_30px_rgba(79,70,229,0.3)]"
              >
                <Sparkles className="w-8 h-8 text-indigo-400 animate-pulse" />
              </motion.div>
              
              {/* Converging Particles */}
              {[...Array(8)].map((_, i) => (
                <motion.div
                  key={i}
                  animate={{ 
                    scale: [0, 1, 0],
                    x: [0, (Math.random() - 0.5) * 150, 0],
                    y: [0, (Math.random() - 0.5) * 150, 0],
                    opacity: [0, 1, 0]
                  }}
                  transition={{ repeat: Infinity, duration: 2, delay: i * 0.2 }}
                  className="absolute w-2 h-2 bg-indigo-400/50 rounded-full blur-sm"
                />
              ))}
            </div>
            
            <motion.p 
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="mt-12 text-indigo-400 text-xs font-black uppercase tracking-[0.4em] italic pl-[0.4em]"
            >
              Calling the Spirits
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {summonResult && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center p-6 backdrop-blur-3xl overflow-hidden"
          >
            {/* Background Atmosphere */}
            <div 
              className="absolute inset-0 transition-all duration-1000"
              style={{ 
                background: isRevealed 
                  ? `radial-gradient(circle at center, ${RARITY_STYLES[summonResult.rarity].glow}, transparent 70%)` 
                  : `radial-gradient(circle at center, rgba(255,255,255,0.05), transparent 70%)`
              }} 
            />

            {!isRevealed ? (
              <motion.div
                initial={{ scale: 0.8, y: 50, rotateY: 180 }}
                animate={{ scale: 1, y: 0, rotateY: 0 }}
                transition={{ type: 'spring', damping: 12 }}
                onClick={() => setIsRevealed(true)}
                className="relative cursor-pointer group"
              >
                <div className="w-64 h-96 bg-zinc-900 rounded-[2.5rem] border-4 border-zinc-800 shadow-2xl flex flex-col items-center justify-center gap-4 relative overflow-hidden">
                   <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.05),transparent)]" />
                   <div className="w-24 h-24 bg-zinc-800 rounded-full flex items-center justify-center animate-pulse">
                     <Sparkles className="w-10 h-10 text-zinc-600" />
                   </div>
                   <p className="text-zinc-600 font-black uppercase tracking-[0.3em] text-xs animate-bounce mt-4">Tap to Reveal</p>
                </div>
                {/* Floaties */}
                <motion.div 
                  animate={{ y: [0, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  className="absolute -top-4 -right-4 w-12 h-12 bg-zinc-800/50 rounded-2xl rotate-12 blur-sm" 
                />
                <motion.div 
                  animate={{ y: [0, 15, 0] }}
                  transition={{ repeat: Infinity, duration: 4 }}
                  className="absolute -bottom-8 -left-4 w-16 h-16 bg-zinc-800/30 rounded-full blur-md" 
                />
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 1.2, opacity: 0, rotateY: -180 }}
                animate={{ scale: 1, opacity: 1, rotateY: 0 }}
                className="flex flex-col items-center"
              >
                <div className={`w-72 h-[420px] rounded-[3rem] p-8 border-4 shadow-[0_0_50px_-10px] flex flex-col items-center justify-between relative overflow-hidden bg-zinc-950 ${RARITY_STYLES[summonResult.rarity].shadow}`}
                     style={{ borderColor: RARITY_STYLES[summonResult.rarity].color }}>
                  
                  {/* Card Background Effects */}
                  <div className={`absolute inset-0 ${RARITY_STYLES[summonResult.rarity].bg} opacity-20`} />
                  
                  <div className="flex flex-col items-center gap-2 z-10 w-full">
                    <motion.div 
                      initial={{ y: -20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.2em] bg-white/10"
                      style={{ color: RARITY_STYLES[summonResult.rarity].color }}
                    >
                      {summonResult.rarity}
                    </motion.div>
                    
                    <motion.h4 
                      initial={{ y: -10, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.3 }}
                      className="text-white font-black text-2xl uppercase italic tracking-tighter text-center"
                    >
                      {summonResult.name}
                    </motion.h4>
                  </div>

                  <motion.div 
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.4 }}
                    className="text-8xl my-6 drop-shadow-[0_0_30px_rgba(255,255,255,0.3)] relative z-10"
                  >
                    {summonResult.emoji}
                    {summonResult.rarity === 'legendary' && (
                      <motion.div 
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 10, ease: 'linear' }}
                        className="absolute inset-0 -z-10 border-4 border-dashed border-amber-500/20 rounded-full scale-150" 
                      />
                    )}
                  </motion.div>

                  <div className="w-full space-y-3 z-10">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 border-b border-white/5 pb-2">
                       <span>Type</span>
                       <span style={{ color: TYPE_COLORS[summonResult.type] }}>{summonResult.type}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 border-b border-white/5 pb-2">
                       <span>Base Stat</span>
                       <span className="text-white">{summonResult.baseValue}</span>
                    </div>
                    {summonResult.isNew && (
                      <div className="bg-indigo-500/20 border border-indigo-500/30 p-3 rounded-2xl flex items-center justify-center gap-2">
                        <Sparkles className="w-3 h-3 text-indigo-400" />
                        <span className="text-indigo-300 text-[8px] font-black uppercase tracking-widest">New Entry!</span>
                      </div>
                    )}
                  </div>

                  {/* Particle Bursts for Epic/Legendary */}
                  {(summonResult.rarity === 'epic' || summonResult.rarity === 'legendary') && (
                    <div className="absolute inset-0 pointer-events-none">
                      {[...Array(12)].map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ x: '50%', y: '50%', opacity: 0 }}
                          animate={{ 
                            x: `${Math.random() * 100}%`, 
                            y: `${Math.random() * 100}%`,
                            opacity: [0, 1, 0],
                            scale: [0, 1.5, 0]
                          }}
                          transition={{ repeat: Infinity, duration: 2 + Math.random() * 2, delay: i * 0.1 }}
                          className="absolute w-1 h-1 rounded-full"
                          style={{ backgroundColor: RARITY_STYLES[summonResult.rarity].color }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <motion.button 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.8 }}
                  onClick={() => setSummonResult(null)}
                  className="mt-12 px-12 py-4 bg-white text-black font-black rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/10 uppercase tracking-widest text-sm"
                >
                  Continue Journey
                </motion.button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PetTab({ 
  pets, 
  gold, 
  activePetId, 
  summonPet, 
  isSummoning, 
  summonResult, 
  setSummonResult, 
  selectPet, 
  buyUpgradePet, 
  setEvolvingPetId, 
  rarityColor, 
  rarityMult, 
  getPetUpgradeCost, 
  activeAbility, 
  abilityCooldowns,
  upgradePetAbility,
  getPetAbilityUpgradeCost
}: any) {
  const [subTab, setSubTab] = useState<'inventory' | 'summon' | 'skills'>('inventory');
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'level' | 'rarity' | 'stage'>('level');

  const filteredInventory = useMemo(() => {
    let result = pets.filter((p: any) => p.owned);
    
    if (filterRarity !== 'all') {
      result = result.filter((p: any) => p.rarity === filterRarity);
    }

    result.sort((a: any, b: any) => {
      if (sortBy === 'level') return b.level - a.level;
      if (sortBy === 'stage') return b.evolutionStage - a.evolutionStage;
      const rarityRank = { legendary: 4, epic: 3, rare: 2, common: 1 };
      return (rarityRank[b.rarity as keyof typeof rarityRank] || 0) - (rarityRank[a.rarity as keyof typeof rarityRank] || 0);
    });

    return result;
  }, [pets, filterRarity, sortBy]);

  return (
    <div className="flex flex-col gap-4 h-full relative">
      <div className="flex gap-2 p-1 bg-zinc-900 rounded-2xl">
        <button 
          onClick={() => setSubTab('inventory')}
          className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${subTab === 'inventory' ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Inventory
        </button>
        <button 
          onClick={() => setSubTab('skills')}
          className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${subTab === 'skills' ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Skills
        </button>
        <button 
          onClick={() => setSubTab('summon')}
          className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${subTab === 'summon' ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Summon
        </button>
      </div>

      {subTab === 'skills' && (
        <div className="flex flex-col gap-4 h-full overflow-hidden">
          {/* Active Pet Ability */}
          <div className="bg-zinc-900/50 p-4 rounded-3xl border border-zinc-800">
            <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
              <Zap className="w-3 h-3 text-yellow-500" />
              Active Pet Ability
            </h3>
            
            {(() => {
              const activePet = pets.find((p: any) => p.instanceId === activePetId);
              const catalogItem = activePet ? PET_CATALOG.find(p => p.id === activePet.id) : null;
              
              if (!activePet || !catalogItem?.ability) {
                return (
                  <div className="py-8 text-center">
                    <p className="text-zinc-600 text-xs italic">No active pet or ability found.</p>
                  </div>
                );
              }

              const cdEnd = abilityCooldowns[activePetId] || 0;
              const isOnCD = Date.now() < cdEnd;
              const remainingCD = Math.ceil((cdEnd - Date.now()) / 1000);
              const isBuffActive = activeAbility && activeAbility.id === activePet.id;

              return (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shadow-lg border-2 ${isBuffActive ? 'bg-yellow-500 border-yellow-400 animate-pulse shadow-yellow-500/20' : 'bg-zinc-800 border-zinc-700'}`}>
                      {activePet.emoji}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-white font-black text-lg uppercase italic">{catalogItem.ability.name}</h4>
                        {isBuffActive && <span className="bg-yellow-500 text-black text-[8px] font-black px-1.5 py-0.5 rounded uppercase animate-bounce">ACTIVE</span>}
                      </div>
                      <p className="text-zinc-400 text-xs italic mt-0.5">{catalogItem.ability.description}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-black uppercase">
                      <span className="text-zinc-500">Cooldown Status</span>
                      <span className={isOnCD ? "text-red-500" : "text-green-500"}>
                        {isOnCD ? `${remainingCD}s Remaining` : "Ready to cast"}
                      </span>
                    </div>
                    <div className="h-1.5 bg-black/40 rounded-full overflow-hidden">
                      {isOnCD ? (
                        <motion.div 
                          initial={{ width: '100%' }}
                          animate={{ width: '0%' }}
                          transition={{ duration: remainingCD, ease: 'linear' }}
                          className="h-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                        />
                      ) : (
                        <div className="h-full w-full bg-green-500/30" />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-black/20 p-2 rounded-xl">
                      <p className="text-zinc-600 text-[8px] font-black uppercase">Level</p>
                      <p className="text-white font-bold text-xs">{activePet.abilityLevel}</p>
                    </div>
                    <div className="bg-black/20 p-2 rounded-xl">
                      <p className="text-zinc-600 text-[8px] font-black uppercase">Effect Scale</p>
                      <p className="text-zinc-300 font-bold text-xs">x{(1 + (activePet.abilityLevel - 1) * 0.2).toFixed(1)}</p>
                    </div>
                  </div>

                  <button 
                    onClick={() => upgradePetAbility(activePet.instanceId)}
                    disabled={gold < getPetAbilityUpgradeCost(activePet)}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white font-black uppercase text-[10px] rounded-2xl transition-all shadow-xl shadow-indigo-500/20 flex flex-col items-center gap-0.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <Zap className="w-3 h-3" />
                      Upgrade Ability
                    </div>
                    <div className="flex items-center gap-1 opacity-80">
                      <Coins className="w-2.5 h-2.5 text-yellow-400" />
                      <span>{formatNumber(getPetAbilityUpgradeCost(activePet))}</span>
                    </div>
                  </button>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="bg-black/20 p-2 rounded-xl">
                      <p className="text-zinc-600 text-[8px] font-black uppercase">Base CD</p>
                      <p className="text-zinc-300 font-bold text-xs">{(catalogItem.ability.cooldown * Math.pow(0.85, activePet.abilityLevel - 1)).toFixed(1)}s</p>
                    </div>
                    <div className="bg-black/20 p-2 rounded-xl">
                      <p className="text-zinc-600 text-[8px] font-black uppercase">Duration</p>
                      <p className="text-zinc-300 font-bold text-xs">{catalogItem.ability.duration > 0 ? `${catalogItem.ability.duration}s` : 'Instant'}</p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="space-y-3">
            <h3 className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] ml-1">Unlocked Abilities</h3>
            <div className="grid grid-cols-1 gap-2 overflow-y-auto max-h-[250px] pr-1 custom-scrollbar">
              {PET_CATALOG.filter(c => pets.some((p: any) => p.id === c.id && p.owned)).map(catalogItem => (
                <div key={catalogItem.id} className="flex items-center gap-3 p-3 bg-zinc-900/30 border border-zinc-800 rounded-2xl">
                  <span className="text-2xl grayscale opacity-50">{catalogItem.emoji}</span>
                  <div>
                    <h5 className="text-white font-black text-[10px] uppercase italic leading-none mb-1">{catalogItem.ability?.name}</h5>
                    <p className="text-zinc-500 text-[9px] font-medium leading-none truncate w-[150px]">{catalogItem.ability?.description}</p>
                  </div>
                  <div className="ml-auto text-right">
                    <span className="text-zinc-600 text-[8px] font-black uppercase block">Cooldown</span>
                    <span className="text-zinc-400 text-[10px] font-bold">{catalogItem.ability?.cooldown}s</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'summon' && (
        <div className="flex flex-col gap-4">
          <div className="bg-zinc-900/50 p-6 rounded-3xl border border-zinc-800 text-center">
            <motion.div 
              animate={{ 
                y: [0, -10, 0],
                rotate: [0, 5, -5, 0]
              }}
              transition={{ repeat: Infinity, duration: 4 }}
              className="w-20 h-20 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-indigo-500/30 relative"
            >
              <div className="absolute inset-0 bg-indigo-500/10 blur-xl animate-pulse rounded-full" />
              <Zap className="w-10 h-10 text-indigo-400 z-10" />
            </motion.div>
            <h3 className="text-white font-black uppercase text-xl mb-1 italic">Summoning Portal</h3>
            <p className="text-zinc-500 text-xs font-bold mb-6 italic">2,000 Gold to summon a companion...</p>
            
            <button 
              onClick={summonPet}
              disabled={gold < 2000 || isSummoning}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-3 transition-all border-b-4 border-indigo-800 active:border-b-0 active:translate-y-1 shadow-lg shadow-indigo-500/30"
            >
              <Coins className="w-5 h-5 text-yellow-400" />
              SUMMON (2,000)
            </button>

            <div className="mt-8 grid grid-cols-2 gap-2">
              <div className="bg-black/40 p-3 rounded-2xl border border-zinc-800 flex flex-col items-center">
                <span className="text-zinc-500 text-[8px] font-black uppercase">Common</span>
                <span className="text-white font-mono text-xs">60.0%</span>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-zinc-800 flex flex-col items-center">
                <span className="text-blue-400 text-[8px] font-black uppercase">Rare</span>
                <span className="text-white font-mono text-xs">25.0%</span>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-zinc-800 flex flex-col items-center">
                <span className="text-purple-400 text-[8px] font-black uppercase">Epic</span>
                <span className="text-white font-mono text-xs">10.0%</span>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-zinc-800 flex flex-col items-center">
                <span className="text-amber-400 text-[8px] font-black uppercase">Legendary</span>
                <span className="text-white font-mono text-xs">5.0%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'inventory' && (
        <div className="flex flex-col gap-3 h-full overflow-hidden">
          <div className="flex flex-wrap gap-2 items-center">
             <div className="flex flex-col gap-1">
               <span className="text-[7px] font-black uppercase text-zinc-600 ml-1">Filter</span>
               <select 
                 value={filterRarity} 
                 onChange={(e) => setFilterRarity(e.target.value)}
                 className="bg-zinc-900 text-[9px] font-black uppercase text-zinc-400 px-2 py-1.5 rounded-xl border border-zinc-800 outline-none hover:border-indigo-500/30 transition-colors"
               >
                 <option value="all">All Rarities</option>
                 <option value="common">Common</option>
                 <option value="rare">Rare</option>
                 <option value="epic">Epic</option>
                 <option value="legendary">Legendary</option>
               </select>
             </div>

             <div className="flex flex-col gap-1">
               <span className="text-[7px] font-black uppercase text-zinc-600 ml-1">Sort</span>
               <select 
                 value={sortBy} 
                 onChange={(e) => setSortBy(e.target.value as any)}
                 className="bg-zinc-900 text-[9px] font-black uppercase text-zinc-400 px-2 py-1.5 rounded-xl border border-zinc-800 outline-none hover:border-indigo-500/30 transition-colors"
               >
                 <option value="level">Level</option>
                 <option value="rarity">Rarity</option>
                 <option value="stage">Stage</option>
               </select>
             </div>

             <div className="text-[10px] text-zinc-500 font-bold ml-auto uppercase self-end mb-1 bg-zinc-900/50 px-2 py-1 rounded-lg">
               {filteredInventory.length} PETS
             </div>
          </div>

          <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1 pb-4 custom-scrollbar">
            {filteredInventory.map((pet: any) => (
              <div key={pet.instanceId} className={`flex items-center gap-4 p-3 rounded-2xl border-2 transition-all ${pet.instanceId === activePetId ? 'border-indigo-500 bg-indigo-500/5' : 'border-zinc-900 bg-zinc-900/40'}`}>
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center relative shadow-lg shrink-0 ${
                  pet.id === 'slime' ? 'bg-green-600' : 
                  pet.id === 'dragon' ? 'bg-red-600' : 
                  pet.id === 'cat' ? 'bg-orange-600' : 
                  pet.id === 'wolf' ? 'bg-zinc-700' : 
                  pet.id === 'owl' ? 'bg-indigo-600' : 
                  'bg-yellow-600'
                }`}>
                  <span className="text-2xl drop-shadow-md">{pet.emoji}</span>
                  {pet.rarity !== 'common' && (
                    <div className={`absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-zinc-900 ${rarityColor(pet.rarity).replace('text-', 'bg-')}`} />
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-white font-black text-xs uppercase truncate italic">{pet.name}</h4>
                    <span className="text-[9px] text-zinc-500 font-bold ml-auto shrink-0">LV {pet.level}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-1">
                    <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-black/40 ${rarityColor(pet.rarity)}`}>{pet.rarity}</span>
                    {pet.evolutionStage > 0 && (
                      <span className="text-indigo-400 text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-500/10">S{pet.evolutionStage}</span>
                    )}
                  </div>
                  {/* Ability Preview */}
                  {(() => {
                    const catalog = PET_CATALOG.find(pc => pc.id === pet.id);
                    if (catalog?.ability) {
                      return (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[7px] text-zinc-500 font-black uppercase tracking-widest leading-none">{catalog.ability.name}</span>
                          <span className="text-[8px] text-zinc-400 font-bold truncate italic leading-none">{catalog.ability.description}</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                <div className="flex flex-col gap-1 shrink-0">
                  {pet.instanceId !== activePetId ? (
                    <button 
                      onClick={() => selectPet(pet.instanceId)}
                      className="px-4 py-1.5 bg-indigo-500 hover:bg-indigo-400 text-white text-[9px] font-black uppercase rounded-lg shadow-sm transition-all"
                    >
                      Equip
                    </button>
                  ) : (
                    <div className="px-4 py-1.5 bg-zinc-800 text-zinc-500 text-[9px] font-black uppercase rounded-lg text-center">Active</div>
                  )}
                  <button
                    onClick={() => buyUpgradePet(pet.instanceId)}
                    disabled={gold < getPetUpgradeCost(pet)}
                    className={`px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 border ${
                      gold >= getPetUpgradeCost(pet) ? 'border-yellow-500/30 bg-zinc-800 text-yellow-500' : 'border-zinc-800 bg-zinc-900 text-zinc-700 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="w-3 h-3 shrink-0" />
                    <span className="text-[10px] font-black">{formatNumber(getPetUpgradeCost(pet))}</span>
                  </button>
                  {pet.level >= 10 && pet.evolutionStage < 2 && (
                    <button
                      onClick={() => setEvolvingPetId(pet.instanceId)}
                      className="px-3 py-1 rounded text-[9px] font-black uppercase bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500 hover:text-white transition-all"
                    >
                      ASCEND
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EvolutionModal({ pet, gold, onClose, onEvolve, rarityColor }: any) {
  const cost = (pet.evolutionStage + 1) * 5000;
  const canAfford = gold >= cost;
  const nextStage = pet.evolutionStage + 1;
  const stageName = nextStage === 1 ? 'Evolved' : 'Ascended';

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-6"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-indigo-500 animate-pulse shadow-[0_0_15px_rgba(99,102,241,1)]" />
      
      <div className="text-center mb-8">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-indigo-400 text-xs font-black uppercase tracking-[0.2em] mb-2"
        >
          Evolution Chamber
        </motion.div>
        <h2 className="text-3xl font-display font-black text-white italic uppercase translate-y-[-4px]">Ascend Companion</h2>
      </div>

      <div className="flex items-center gap-12 mb-12">
        {/* Current Form */}
        <div className="flex flex-col items-center gap-4">
          <div className="w-24 h-24 rounded-3xl bg-zinc-900 border border-zinc-800 flex items-center justify-center relative overflow-hidden grayscale opacity-50">
             <span className="text-4xl">{pet.emoji}</span>
             <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
          </div>
          <div className="text-center">
            <div className="text-zinc-500 text-[10px] uppercase font-bold">Current</div>
            <div className="text-zinc-400 font-bold text-sm">Stage {pet.evolutionStage}</div>
          </div>
        </div>

        <motion.div 
          animate={{ x: [0, 5, 0] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
        >
          <ChevronRight className="w-8 h-8 text-indigo-500" />
        </motion.div>

        {/* Next Form */}
        <div className="flex flex-col items-center gap-4">
          <div className="w-32 h-32 rounded-3xl bg-indigo-500/10 border-2 border-indigo-500 flex items-center justify-center relative overflow-hidden shadow-[0_0_30px_rgba(99,102,241,0.3)]">
             <span className="text-6xl drop-shadow-[0_0_15px_rgba(99,102,241,0.8)] animate-bounce">{pet.emoji}</span>
             <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-indigo-500/20 to-transparent" />
          </div>
          <div className="text-center">
            <div className="text-indigo-400 text-[10px] uppercase font-black tracking-widest">{stageName}</div>
            <div className="text-white font-black text-lg underline decoration-indigo-500 decoration-2 underline-offset-4">{pet.name}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 w-full max-w-xs mb-8">
        <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-2xl">
          <div className="flex justify-between items-center mb-3">
            <span className="text-zinc-400 text-xs font-bold uppercase">Multipliers</span>
            <div className="flex items-center gap-2">
               <span className="text-zinc-500 italic text-sm">x{Math.pow(2, pet.evolutionStage)}</span>
               <ChevronRight className="w-3 h-3 text-zinc-700" />
               <span className="text-indigo-400 font-black text-sm">x{Math.pow(2, nextStage)}</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-500 uppercase font-black">Level Required</span>
              <span className={pet.level >= 10 ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                Lv 10 (Current: {pet.level})
              </span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-500 uppercase font-black">Stat Power</span>
              <span className="text-green-400 font-bold">+100% Boost</span>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl flex justify-between items-center">
          <div className="flex flex-col">
            <span className="text-zinc-500 text-[9px] uppercase font-black">Evolution Cost</span>
            <div className="flex items-center gap-1.5 text-yellow-500 text-xl font-display font-black">
              <Coins className="w-5 h-5" />
              {formatNumber(cost)}
            </div>
          </div>
          {!canAfford && (
            <div className="text-red-500 text-[9px] font-black uppercase text-right">
              Insufficient<br/>Funds
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button 
          onClick={onEvolve}
          disabled={!canAfford || pet.level < 10}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 font-black py-4 rounded-2xl border-b-4 border-indigo-800 disabled:border-b-0 active:border-b-0 active:translate-y-1 transition-all shadow-lg shadow-indigo-500/20"
        >
          {pet.level < 10 ? 'LEVEL 10 REQUIRED' : 'INITIALIZE EVOLUTION'}
        </button>
        <button 
          onClick={onClose}
          className="w-full py-2 text-zinc-500 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors"
        >
          Cancel Process
        </button>
      </div>
    </motion.div>
  );
}

function WorldMapTab({ stage }: { stage: number }) {
  return (
    <div className="flex flex-col gap-6 p-4 h-full overflow-y-auto custom-scrollbar">
      <div className="text-center mb-2">
        <h2 className="text-white font-black text-2xl uppercase italic tracking-tighter">World Map</h2>
        <p className="text-zinc-500 text-[10px] font-black uppercase tracking-widest mt-1">Conquer all regions of the sticklands</p>
      </div>

      <div className="space-y-4">
        {WORLD_MAP.map((world, index) => {
          const isUnlocked = stage >= world.startStage;
          const isCurrent = stage >= world.startStage && stage <= world.endStage;
          const progress = isUnlocked ? Math.min(100, Math.max(0, ((stage - world.startStage) / (world.endStage - world.startStage)) * 100)) : 0;

          return (
            <motion.div 
              key={world.id}
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: index * 0.1 }}
              className={`p-5 rounded-[2rem] border-2 transition-all relative overflow-hidden ${
                isCurrent 
                  ? 'bg-zinc-900 border-indigo-500 shadow-xl shadow-indigo-500/10' 
                  : isUnlocked 
                    ? 'bg-zinc-900 border-zinc-800 opacity-80' 
                    : 'bg-black/40 border-zinc-900 opacity-40 grayscale'
              }`}
            >
              {/* Background Accent */}
              {isUnlocked && (
                <div className={`absolute top-0 right-0 w-32 h-32 opacity-10 blur-3xl rounded-full translate-x-16 -translate-y-16 ${world.bgColor}`} />
              )}

              <div className="flex items-center gap-5 relative z-10">
                <div className={`w-16 h-16 rounded-3xl flex items-center justify-center shrink-0 shadow-lg ${
                  isUnlocked ? world.bgColor : 'bg-zinc-800'
                }`}>
                  <MapIcon className={`w-8 h-8 ${isUnlocked ? 'text-black' : 'text-zinc-600'}`} />
                </div>

                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className={`font-black text-lg uppercase italic ${isUnlocked ? 'text-white' : 'text-zinc-600'}`}>
                      {isUnlocked ? world.name : ' LOCKED REGION '}
                    </h4>
                    {isCurrent && (
                      <span className="bg-indigo-500 text-black text-[8px] font-black px-2 py-0.5 rounded-full uppercase">Current</span>
                    )}
                  </div>
                  
                  <p className="text-zinc-500 text-[10px] font-medium leading-tight mb-3">
                    {isUnlocked ? world.description : `Reach Stage ${world.startStage} to explore this area.`}
                  </p>

                  {isUnlocked && (
                    <div className="mb-4 bg-black/30 rounded-xl p-2 border border-white/5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{world.boss.emoji}</span>
                        <div>
                          <h5 className="text-[10px] font-black uppercase text-red-500 leading-none">Region Boss</h5>
                          <p className="text-white text-xs font-bold">{world.boss.name}</p>
                        </div>
                      </div>
                      <p className="text-[8px] text-zinc-400 mt-1 uppercase italic font-bold">Mechanic: {world.boss.mechanic}</p>
                    </div>
                  )}

                  {isUnlocked && (
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[8px] font-black uppercase text-zinc-500">
                        <span>Region Completion</span>
                        <span>{Math.floor(progress)}%</span>
                      </div>
                      <div className="h-1 bg-black/40 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                          className={`h-full ${world.bgColor}`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function GalleryTab({ galleryPets, selectedGalleryPetId, setSelectedGalleryPetId, rarityColor }: any) {
  return (
    <div className="flex flex-col gap-4 overflow-hidden h-full relative">
       <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-3xl text-center shadow-inner relative overflow-hidden group">
         <div className="absolute inset-0 bg-indigo-500/5 translate-y-full group-hover:translate-y-0 transition-transform duration-700" />
         <p className="text-indigo-400 text-xs font-black uppercase italic tracking-wide relative z-10 flex items-center justify-center gap-2">
           <BookOpen className="w-4 h-4" />
           Stickman Bestiary
         </p>
         <p className="text-zinc-500 text-[10px] font-bold uppercase mt-1 relative z-10">
           {galleryPets.filter((p: any) => p.isDiscovered).length} / {PET_CATALOG.length} Species Cataloged
         </p>
       </div>
       
       <div className="grid grid-cols-1 gap-3 overflow-y-auto pr-1 pb-4 custom-scrollbar">
         {galleryPets.map((entry: any) => (
            <button 
              key={entry.id} 
              onClick={() => entry.isDiscovered && setSelectedGalleryPetId(entry.id)}
              className={`p-4 rounded-[2rem] border-2 flex items-center gap-5 transition-all relative overflow-hidden text-left group ${entry.isDiscovered ? 'bg-zinc-900 border-zinc-800 shadow-xl hover:border-indigo-500/50 hover:bg-zinc-800/80' : 'bg-zinc-950/50 border-zinc-900 border-dashed opacity-40 cursor-default'}`}
            >
              {!entry.isDiscovered && <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px] z-10" />}
              
              <div className={`w-20 h-20 rounded-3xl flex items-center justify-center relative shrink-0 shadow-lg group-hover:scale-105 transition-transform ${!entry.isDiscovered ? 'bg-zinc-900' : entry.id === 'slime' ? 'bg-green-600' : entry.id === 'dragon' ? 'bg-red-600' : entry.id === 'cat' ? 'bg-orange-600' : entry.id === 'wolf' ? 'bg-zinc-700' : entry.id === 'owl' ? 'bg-indigo-600' : 'bg-yellow-600'}`}>
                 {entry.isDiscovered ? (
                   <span className="text-4xl drop-shadow-md">{entry.emoji}</span>
                 ) : (
                   <div className="text-zinc-800 text-3xl font-black">?</div>
                 )}
              </div>

              <div className="flex-1 min-w-0 z-20">
                <div className="flex items-center justify-between mb-1">
                  <h4 className={`font-black text-sm uppercase italic truncate ${entry.isDiscovered ? 'text-white' : 'text-zinc-700'}`}>
                    {entry.isDiscovered ? entry.best.name : '?????'}
                  </h4>
                  {entry.isDiscovered && <Info className="w-4 h-4 text-zinc-600 group-hover:text-indigo-400 transition-colors" />}
                </div>
                
                {entry.isDiscovered ? (
                  <div className="space-y-2">
                    <p className="text-zinc-500 text-[10px] font-medium leading-tight line-clamp-1">
                      {entry.description}
                    </p>
                    <div className="flex items-center gap-2">
                       <div className={`text-[10px] font-black ${rarityColor(entry.best.rarity)} flex items-center gap-1`}>
                         <div className={`w-1.5 h-1.5 rounded-full ${rarityColor(entry.best.rarity).replace('text-', 'bg-')}`} />
                         {entry.best.rarity.toUpperCase()}
                       </div>
                       <div className="text-[10px] font-black text-zinc-600">|</div>
                       <div className="text-[10px] font-black text-indigo-400">LV {entry.best.level}</div>
                    </div>
                  </div>
                ) : (
                  <div className="h-4 w-24 bg-zinc-900 rounded-full animate-pulse" />
                )}
              </div>
            </button>
         ))}
       </div>

       {/* Bestiary Detail Overlay */}
       <AnimatePresence>
         {selectedGalleryPetId && (
           <motion.div 
             initial={{ opacity: 0, x: 20 }}
             animate={{ opacity: 1, x: 0 }}
             exit={{ opacity: 0, x: 20 }}
             className="absolute inset-0 bg-zinc-950 z-40 rounded-2xl flex flex-col p-6 overflow-hidden"
           >
              {(() => {
                const pet = PET_CATALOG.find(p => p.id === selectedGalleryPetId);
                const discovery = galleryPets.find((p: any) => p.id === selectedGalleryPetId);
                if (!pet || !discovery) return null;

                return (
                  <div className="flex flex-col h-full">
                    <div className="flex items-center justify-between mb-6">
                       <h2 className="text-white font-black text-xl italic uppercase tracking-tighter">Encyclopedia</h2>
                       <button 
                         onClick={() => setSelectedGalleryPetId(null)}
                         className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl transition-colors"
                       >
                         <LogOut className="w-5 h-5 rotate-180" />
                       </button>
                    </div>

                    <div className="flex flex-col items-center mb-8">
                       <div className={`w-32 h-32 rounded-[2.5rem] flex items-center justify-center relative shadow-2xl mb-6 ${pet.id === 'slime' ? 'bg-green-600' : pet.id === 'dragon' ? 'bg-red-600' : pet.id === 'cat' ? 'bg-orange-600' : pet.id === 'wolf' ? 'bg-zinc-700' : pet.id === 'owl' ? 'bg-indigo-600' : 'bg-yellow-600'}`}>
                         <span className="text-6xl drop-shadow-lg">{pet.emoji}</span>
                         <div className="absolute -bottom-2 px-4 py-1 bg-black text-white text-[10px] font-black rounded-full border border-white/10 uppercase italic">
                           Class: {pet.type}
                         </div>
                       </div>
                       <h3 className="text-2xl font-black text-white italic uppercase">{discovery.best.name}</h3>
                       <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${rarityColor(discovery.best.rarity)}`}>
                         Highest Specimen: {discovery.best.rarity}
                       </p>
                    </div>

                    <div className="space-y-6 overflow-y-auto pr-1 custom-scrollbar">
                       <section className="bg-zinc-900/50 p-4 rounded-3xl border border-zinc-800/50">
                          <h5 className="text-indigo-400 text-[10px] font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                            <Activity className="w-3 h-3" />
                            Battle Wisdom
                          </h5>
                          <p className="text-zinc-300 text-sm italic font-medium leading-relaxed">
                            "{pet.lore}"
                          </p>
                       </section>

                       <section className="grid grid-cols-2 gap-3">
                          <div className="bg-zinc-900/80 p-3 rounded-2xl">
                            <p className="text-zinc-500 text-[8px] font-black uppercase mb-1">Base Efficiency</p>
                            <p className="text-white font-black text-xs">+{pet.baseValue} {pet.type.toUpperCase()}</p>
                          </div>
                          <div className="bg-zinc-900/80 p-3 rounded-2xl">
                            <p className="text-zinc-500 text-[8px] font-black uppercase mb-1">Max Level Reached</p>
                            <p className="text-white font-black text-xs">Level {discovery.best.level}</p>
                          </div>
                       </section>

                       <section className="bg-yellow-500/5 p-4 rounded-3xl border border-yellow-500/10">
                          <h5 className="text-yellow-500 text-[10px] font-black uppercase tracking-widest mb-2">Did You Know?</h5>
                          <p className="text-zinc-400 text-xs italic leading-relaxed">
                            {pet.trivia}
                          </p>
                       </section>

                       <section className="bg-zinc-900/40 p-4 rounded-3xl border border-dashed border-zinc-800">
                          <h5 className="text-zinc-600 text-[10px] font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                            <Sparkles className="w-3 h-3" />
                            Secret Record
                          </h5>
                          <p className="text-zinc-500 text-xs italic leading-relaxed blur-[2px] hover:blur-none transition-all duration-500 cursor-help">
                            {pet.secret}
                          </p>
                       </section>
                    </div>
                  </div>
                );
              })()}
           </motion.div>
         )}
       </AnimatePresence>
    </div>
  );
}

function UpgradeButton({ icon, color, label, level, value, cost, canAfford, onClick }: any) {
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      disabled={!canAfford}
      onClick={onClick}
      className={`relative overflow-hidden group h-20 rounded-xl border ${
        canAfford ? 'border-zinc-700 bg-zinc-800' : 'border-zinc-800 bg-zinc-900/50 opacity-60'
      } flex flex-col p-2 text-left transition-all`}
    >
      <div className="flex justify-between items-center mb-1">
        <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">{label}</span>
        <div className={`p-1 rounded-md ${color} scale-90`}>
          {icon}
        </div>
      </div>
      
      <div className="mt-auto flex items-end justify-between">
        <div>
          <div className="text-[9px] text-zinc-400">Lv {level}</div>
          <div className="text-sm font-display font-black text-white">{value}</div>
        </div>
        
        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${
          canAfford ? 'bg-zinc-700 text-yellow-500' : 'bg-black/40 text-zinc-600'
        }`}>
          <Coins className="w-2.5 h-2.5" />
          <span className="text-[10px] font-black font-display">{formatNumber(cost)}</span>
        </div>
      </div>
      
      {/* ProgressBar Background */}
      <div className="absolute bottom-0 left-0 h-0.5 bg-zinc-700 w-full overflow-hidden">
        <motion.div 
          className={`h-full ${color}`}
          initial={{ width: '0%' }}
          animate={{ width: `${(level % 10) * 10}%` }}
        />
      </div>
    </motion.button>
  );
}

function NavIcon({ icon, label, active = false, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1 transition-colors ${active ? 'text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
    >
      <div className={`p-2 rounded-xl transition-all ${active ? 'bg-zinc-800 scale-110 shadow-lg shadow-black/50' : ''}`}>
        {React.cloneElement(icon, { size: 20 })}
      </div>
      <span className="text-[9px] font-black uppercase tracking-tight">{label}</span>
    </button>
  );
}
