export type DayId = 1 | 2 | 3;

export type TemplateId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type PhaseType = 'phase1_read' | 'phase2_work' | 'phase3_transition';

export type CompetencyKey =
  | 'pengumpulan_data'
  | 'penetapan_masalah'
  | 'penyelesaian_masalah'
  | 'pencatatan_pelaporan'
  | 'komunikasi_efektif'
  | 'sikap_profesional';

export type DrugVisualCondition =
  | 'baik'
  | 'rusak'
  | 'bocor'
  | 'kedaluwarsa'
  | 'segel_rusak'
  | 'endapan';

export type DrugGolongan = 'bebas' | 'bebas_terbatas' | 'owa' | 'keras' | 'narkotika' | 'psikotropika' | 'sitotoksik';

export type DrugFormShape =
  | 'box_tablet'
  | 'bottle_syrup'
  | 'tube_cream'
  | 'inhaler_mdi'
  | 'vial_injection'
  | 'insulin_pen'
  | 'suppository_box'
  | 'blister_pack';

export type WasteColor = 'kuning' | 'cokelat' | 'ungu' | 'merah' | 'hitam' | 'safety_box';

export type NpcRole =
  | 'penguji'
  | 'pasien_dewasa'
  | 'pasien_hamil'
  | 'pasien_lansia'
  | 'pasien_kemo'
  | 'dokter_dpjp'
  | 'saksi_dinkes';

export interface DrugPropConfig {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  shape: DrugFormShape;
  golongan: DrugGolongan;
  batch: string;
  ed: string;
  condition: DrugVisualCondition;
  conditionNote: string;
  isDistractor?: boolean;
  isRecommended?: boolean;
  shouldQuarantine?: boolean;
  wasteCategory?: WasteColor;
  storageInfo?: string;
  shelfZone?: 'bebas' | 'owa' | 'keras' | 'table' | 'quarantine' | 'trolley';
}

export interface HiddenClue {
  id: string;
  label: string;
  detail: string;
  keywords: string[];
  npcResponse: string;
  competency: CompetencyKey;
}

export interface DialoguePrompt {
  id: string;
  label: string;
  utterance: string;
  unlocksClueId?: string;
  npcReply: string;
  isTeachBack?: boolean;
  isIntro?: boolean;
}

export type VoiceGender = 'male' | 'female';

export interface NpcConfig {
  name: string;
  gender?: VoiceGender;
  role: NpcRole;
  roleLabel: string;
  greeting: string;
  fallbackReply: string;
  clinicalProfile?: string;
  hiddenClues: HiddenClue[];
  quickPrompts: DialoguePrompt[];
}

export interface LabDataVisual {
  type: 'hplc' | 'uv_vis' | 'dissolution' | 'lod' | 'factor' | 'stability' | 'rko' | 'rop' | 'vital_signs' | 'naranjo';
  title: string;
  subtitle: string;
  summaryRows: Array<{ label: string; value: string; unit?: string; status?: 'normal' | 'warning' | 'critical' }>;
  chartPoints?: Array<{ x: number; y: number; label?: string }>;
  equation?: string;
  specLimit?: string;
}

export interface WorksheetField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'multiselect' | 'textarea' | 'radio';
  stage?: 1 | 2; // For Template 1 ACC staged flow
  placeholder?: string;
  unit?: string;
  options?: Array<{ value: string; label: string }>;
  correctValues?: string[]; // Acceptable answers or substrings
  numericTarget?: { value: number; tolerance: number };
  competency: CompetencyKey;
  points: number;
  hint?: string;
}

export interface StationConfig {
  id: string; // e.g., "D1-S1"
  day: DayId;
  stationNumber: number; // 1..10
  templateId: TemplateId;
  templateName: string;
  blueprintArea: 'Pembuatan' | 'Distribusi' | 'Pelayanan' | 'Istirahat';
  title: string;
  shortSubtitle: string;
  isRestStation?: boolean;
  hasMicInteraction: boolean;
  hasStagedAcc?: boolean; // Template 1
  requiresSterileApd?: boolean; // Template 2 & T8 Sterile
  requiresWasteSorting?: boolean; // Day 2 S10
  requiresQuarantineSorting?: boolean; // Day 1 S2, Day 3 S1
  isPlaceholder?: boolean; // Day 3 S10
  doorInstruction: {
    scenario: string;
    patientOrProductData: string[];
    tasks: string[];
    timeNote: string;
  };
  allowedReferences: string[]; // IDs from Lampiran D
  drugs: DrugPropConfig[];
  npc?: NpcConfig;
  labData?: LabDataVisual;
  worksheetTitle: string;
  worksheetFields: WorksheetField[];
  pembahasan: string;
  examinerFeedbackGood: string;
  examinerFeedbackImprove: string;
  targetBadgeId?: string;
}

export interface RubricTriggerLog {
  id: string;
  stationId: string;
  competency: CompetencyKey;
  label: string;
  points: number;
  xp: number;
  timestamp: number;
}

export interface StationRuntimeState {
  stationId: string;
  washedHands: boolean;
  apdEquipped: string[];
  apdCorrectOrder: boolean;
  openedReferences: string[];
  inspectedObjectIds: string[];
  unlockedClueIds: string[];
  transcript: Array<{ speaker: 'peserta' | 'npc'; text: string; time: string; clueUnlocked?: string }>;
  worksheetAnswers: Record<string, string | string[]>;
  stage1AccApproved: boolean;
  stage1AccFeedback?: string;
  quarantineSelections: Record<string, 'layak' | 'karantina'>;
  wasteSelections: Record<string, string>;
  selectedDrugIds: string[];
  demonstratedDevice: boolean;
  reconstitutionVolumeMl: number;
  submitted: boolean;
  triggers: RubricTriggerLog[];
}

export interface StationResultSummary {
  stationId: string;
  stationNumber: number;
  title: string;
  templateId: TemplateId;
  isRestStation?: boolean;
  scorePercent: number;
  competencyScores: Record<CompetencyKey, number>;
  earnedXp: number;
  highlights: string[];
  missedItems: string[];
  pembahasan: string;
  feedback: string;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  competency: CompetencyKey | 'all';
  requirement: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatarColor: string;
  day: DayId;
  scorePercent: number;
  xp: number;
  levelTitle: string;
  badgesCount: number;
  date: string;
}

export interface ReferenceBook {
  id: string;
  shortName: string;
  fullName: string;
  category: string;
  templates: TemplateId[];
  entries: Array<{
    topic: string;
    keywords: string[];
    content: string;
    formulaOrRule?: string;
  }>;
}
