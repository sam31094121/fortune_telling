'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useDisplayText } from '@/components/useDisplayText';
import LunarBirthdayInput from '@/components/LunarBirthdayInput';
import { getAnalysisIdentityTarget, IDENTITY_TARGET_UPDATED_EVENT, type AnalysisIdentityTarget } from '@/lib/identity-split-client';
import { readSelfBirthProfile, saveSelfBirthProfile } from '@/lib/self-profile-client';
import { readCanonicalBirthProfile, saveCanonicalBirthProfile } from '@/lib/canonical-birth-profile-client';
import { fromUnifiedBirthProfile, toUnifiedBirthProfile } from '@/lib/canonical-birth-profile';
import { SHICHEN_LIST } from '@/lib/shichen-engine';

export type BirthGender = 'male' | 'female';
export type BirthCalendarType = 'solar' | 'lunar';
export type BirthHourBranch = 'zi' | 'chou' | 'yin' | 'mao' | 'chen' | 'si' | 'wu' | 'wei' | 'shen' | 'you' | 'xu' | 'hai' | 'unknown';

/**
 * 「按了我知道時辰，但還沒點任何一張卡」的中間狀態。
 *
 * 原本按下「我知道出生時辰」會直接把值設成午時，欄位立刻顯示「完成」、送出鍵亮起——
 * 客戶沒選過，卻拿到用午時排出來的卦象與紫微夫妻宮，而且畫面告訴他已經完成了。
 * 這個哨兵值讓面板打開、但不算完成，逼使用者真的點一張。
 *
 * 只有傳入 requireExplicitHourPick 的頁面才會產生這個值，其他頁面行為完全不變。
 */
export const HOUR_BRANCH_PENDING = 'pending';

/** 時辰是否真的被選過（'pending' 不算）。 */
export function isHourBranchChosen(value: BirthProfile): boolean {
  if (value.timeUnknown) return true;
  const branch = value.birthHourBranch;
  return Boolean(branch && branch !== HOUR_BRANCH_PENDING);
}

export type BirthProfile = {
  name?: string;
  gender?: BirthGender | string;
  birthDate?: string;
  birthTime?: string;
  birthHourBranch?: BirthHourBranch | string;
  birthPlace?: string;
  country?: string;
  city?: string;
  calendarType?: BirthCalendarType;
  timeUnknown?: boolean;
};

export type UnifiedBirthFormFields = {
  name?: boolean;
  gender?: boolean;
  birthDate?: boolean;
  birthTime?: boolean;
  birthHourBranch?: boolean;
  birthPlace?: boolean;
  calendarType?: boolean;
};

export type BirthFormCopy = {
  progressTitle?: string;
  unknownHourHint?: string;
  hourPickerHint?: string;
};

type UnifiedBirthFormProps = {
  value: BirthProfile;
  fields: UnifiedBirthFormFields;
  missing?: string[];
  disabled?: boolean;
  submitLabel?: string;
  loadingLabel?: string;
  isSubmitting?: boolean;
  dateAccent?: 'violet' | 'amber' | 'pink' | 'cyan';
  /**
   * 按「我知道出生時辰」時不預先塞值，客戶一定要自己點一張時辰卡。
   * 預設 false＝維持既有行為，不影響其他已上線的卡片。
   */
  requireExplicitHourPick?: boolean;
  /** Opt-in caller readiness; defaults retain partial/unknown-hour flows. */
  hourCompletion?: { done: boolean; text: string; message: string };
  requireKnownHour?: boolean;
  afterHourPicker?: ReactNode;
  /** Only changes caller-specific wording; defaults and readiness rules remain unchanged. */
  copy?: BirthFormCopy;
  /**
   * 呼叫端已經用 CSS 把送出鈕與進度總覽藏起來、改用自己的按鈕時傳 true：
   * 這裡會一併從無障礙樹與 Tab 順序移除，讀屏才不會唸到兩顆同名按鈕。
   */
  hideSubmitChrome?: boolean;
  /** 標為選填的欄位（目前只支援姓名）：標籤寫「選填」、總覽不列為待填。計算用不到姓名的卡片使用。 */
  optionalFields?: Array<'name'>;
  /** 呼叫端已核對本人資料時，避免再次由全域儲存覆蓋。 */
  autoFillIdentity?: boolean;
  /** 私密或一次性排盤可停用寫入共用出生資料；其他頁面維持原行為。 */
  persistIdentity?: boolean;
  onChange: (value: BirthProfile) => void;
  onSubmit: (value: BirthProfile) => void;
};

const HOUR_BRANCH_ORDER: BirthHourBranch[] = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const HOUR_BRANCH_TIME: Record<Exclude<BirthHourBranch, 'unknown'>, string> = {
  zi: '23:30',
  chou: '01:30',
  yin: '03:30',
  mao: '05:30',
  chen: '07:30',
  si: '09:30',
  wu: '11:30',
  wei: '13:30',
  shen: '15:30',
  you: '17:30',
  xu: '19:30',
  hai: '21:30',
};

export function convertTimeToHourBranch(time?: string): BirthHourBranch | undefined {
  if (!time) return undefined;
  const hour = Number(time.split(':')[0]);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return undefined;
  if (hour === 23 || hour === 0) return 'zi';
  if (hour <= 2) return 'chou';
  if (hour <= 4) return 'yin';
  if (hour <= 6) return 'mao';
  if (hour <= 8) return 'chen';
  if (hour <= 10) return 'si';
  if (hour <= 12) return 'wu';
  if (hour <= 14) return 'wei';
  if (hour <= 16) return 'shen';
  if (hour <= 18) return 'you';
  if (hour <= 20) return 'xu';
  return 'hai';
}

export function hourBranchToBirthTime(branch?: string): string | undefined {
  if (!branch || branch === 'unknown') return undefined;
  return HOUR_BRANCH_TIME[branch as Exclude<BirthHourBranch, 'unknown'>];
}

/** 欄位是否已完成（完成後紅色警告即刻消失，不等下次送出） */
function isFieldDone(value: BirthProfile, key: string): boolean {
  if (key === 'name') return (value.name ?? '').trim().length >= 2;
  if (key === 'birthDate') return Boolean(value.birthDate);
  if (key === 'gender') return Boolean(value.gender);
  if (key === 'birthPlace') return Boolean(value.country && value.city);
  if (key === 'birthHourBranch') return isHourBranchChosen(value);
  return false;
}

function hasMissing(missing: string[] | undefined, key: string) {
  return Boolean(missing?.includes(key));
}

function fieldFrameClass(missing: string[] | undefined, key: string, value?: BirthProfile) {
  const stillMissing = hasMissing(missing, key) && !(value && isFieldDone(value, key));
  return `rounded-2xl border p-5 ${stillMissing ? 'border-rose-300/45 bg-rose-500/10 shadow-[0_0_22px_rgba(244,63,94,0.2)]' : 'border-white/10 bg-white/[0.04]'}`;
}

function ChoiceButton({ active, alert, children, onClick, tone = 'amber' }: { active: boolean; alert?: boolean; children: ReactNode; onClick: () => void; tone?: 'amber' | 'cyan' }) {
  const activeClass = tone === 'cyan'
    ? 'border-cyan-200/70 bg-cyan-300/16 text-cyan-50 shadow-[0_0_22px_rgba(34,211,238,0.14)]'
    : 'border-amber-200/70 bg-amber-300/16 text-amber-50 shadow-[0_0_22px_rgba(251,191,36,0.16)]';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border px-5 py-5 text-left transition ${active ? activeClass : alert ? 'border-rose-300/55 bg-rose-500/10 text-rose-100' : `border-white/10 bg-black/18 text-[color:var(--text-sub)] ${tone === 'cyan' ? 'hover:border-cyan-200/35' : 'hover:border-amber-200/35'}`}`}
    >
      {children}
    </button>
  );
}

export function HourBranchSelector({ value, unknown, missing, requireExplicitPick = false, requireKnownHour = false, copy, onChange }: { value?: string; unknown?: boolean; missing?: boolean; requireExplicitPick?: boolean; requireKnownHour?: boolean; copy?: BirthFormCopy; onChange: (branch: BirthHourBranch) => void }) {
  const knownSelected = Boolean(value && value !== 'unknown' && !unknown);
  /** 面板開著、但客戶還沒點任何一張卡。 */
  const awaitingPick = value === HOUR_BRANCH_PENDING;
  /* 手機修復（2026-08-12）：展開時辰卡後自動捲到眼前，客戶才知道要在這裡點選（原本展開在畫面外，像壞掉） */
  const panelRef = useRef<HTMLDivElement | null>(null);
  const prevKnownRef = useRef(knownSelected);
  useEffect(() => {
    if (knownSelected && !prevKnownRef.current) {
      window.setTimeout(() => panelRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
    }
    prevKnownRef.current = knownSelected;
  }, [knownSelected]);

  const selectedItem = knownSelected
    ? SHICHEN_LIST[HOUR_BRANCH_ORDER.findIndex((branch) => branch === value)]
    : undefined;

  return (
    <div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <ChoiceButton active={Boolean(unknown || value === 'unknown')} alert={missing} onClick={() => onChange('unknown')}>
          <span className="block text-base font-black"><HomeTranslatedText text={"不知道出生時辰"} /></span>
          <span className="mt-1.5 block text-xs font-semibold leading-5"><HomeTranslatedText text={copy?.unknownHourHint ?? (requireKnownHour ? '神煞易經需要出生時辰；不知道時暫不排盤，確認後可回來補填。' : '不知道也沒關係，先算得出來的部分；之後補上時辰會更完整。')} /></span>
        </ChoiceButton>
        <ChoiceButton active={knownSelected} alert={missing} tone="cyan" onClick={() => onChange((knownSelected ? value : requireExplicitPick ? HOUR_BRANCH_PENDING : 'wu') as BirthHourBranch)}>
          <span className="block text-base font-black"><HomeTranslatedText text={"我知道出生時辰"} /></span>
          <span className="mt-1.5 block text-xs font-semibold leading-5"><HomeTranslatedText text={"點下去會展開 12 張時辰卡，直接點選，不需手打。"} /></span>
        </ChoiceButton>
      </div>

      {knownSelected && (
        <div ref={panelRef} className="mt-5 scroll-mt-24 rounded-2xl border border-cyan-300/40 bg-cyan-950/20 p-4 shadow-[0_0_30px_rgba(34,211,238,0.18)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black tracking-wide text-cyan-100"><HomeTranslatedText text={"👇 請點選你的出生時辰"} /></span>
            <span className="text-xs font-bold text-cyan-200/90"><HomeTranslatedText text={"標準十二時辰"} /></span>
          </div>
          {selectedItem && (
            <div className="mb-3 rounded-xl border border-cyan-200/45 bg-cyan-300/12 px-4 py-2.5 text-sm font-black text-cyan-50"><HomeTranslatedText text={"✓ 已選擇："} /><HomeTranslatedText text={selectedItem.label} />（{selectedItem.range}<HomeTranslatedText text={"）——選錯可直接點別張更換"} /></div>
          )}
          {awaitingPick && (
            <div className="mb-3 rounded-xl border border-amber-200/45 bg-amber-300/12 px-4 py-2.5 text-sm font-black text-amber-50" role="status"><HomeTranslatedText text={copy?.hourPickerHint ?? (requireKnownHour ? '還沒選——請在下面點選出生時辰；不知道時暫不產生神煞易經。' : '還沒選——下面 12 張點一張就好。不確定的話，回上面選「不知道出生時辰」也算得出來。')} /></div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {SHICHEN_LIST.map((item, index) => {
              const branch = HOUR_BRANCH_ORDER[index];
              if (branch === 'unknown') return null;
              const selected = value === branch;
              return (
                <button
                  key={branch}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(branch)}
                  data-hour-card={branch}
                  data-hour-selected={selected ? 'true' : 'false'}
                  className={`relative min-h-[88px] rounded-xl border px-2 py-4 text-left transition-all [overflow-wrap:normal] [hyphens:none] active:scale-[0.97] ${selected ? 'border-cyan-200 bg-cyan-400/20 text-cyan-100 shadow-[0_0_18px_rgba(255,255,255,0.18)]' : 'border-white/10 bg-white/5'}`}
                >
                  {selected && <span aria-hidden="true" className="absolute right-1.5 top-1.5 text-[11px] font-black leading-none text-cyan-100">✓</span>}
                  <p className={`text-base font-black leading-5 [overflow-wrap:normal] [word-break:keep-all] [hyphens:none] [&_span]:[overflow-wrap:normal] sm:text-lg ${selected ? 'text-cyan-100' : 'text-[color:var(--text-main)]'}`} data-word-label={item.label}><HomeTranslatedText text={item.label} /></p>
                  <p className="mt-0.5 text-xs font-semibold text-[color:var(--text-sub)]">{item.range}</p>
                  <p className="mt-1 text-xs leading-5 text-[color:var(--text-sub)] [overflow-wrap:normal] [word-break:normal] [hyphens:none] [&_span]:[overflow-wrap:normal] [&_span]:[word-break:normal] [&_span]:[hyphens:none]"><HomeTranslatedText text={item.period} /></p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function UnifiedBirthForm({
  value,
  fields,
  missing = [],
  disabled = false,
  submitLabel = '開始分析',
  loadingLabel = '運算中...',
  isSubmitting = false,
  dateAccent = 'amber',
  requireExplicitHourPick = false,
  requireKnownHour = false,
  hourCompletion,
  afterHourPicker,
  copy,
  hideSubmitChrome = false,
  optionalFields = [],
  autoFillIdentity = true,
  persistIdentity = true,
  onChange,
  onSubmit,
}: UnifiedBirthFormProps) {
  // ===== 本人資料檔案：選「自己」自動帶入之前填過的資料，不用重複填寫 =====
  const nameInputId = useId();
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  /** Merge against the latest profile synchronously so rapid field updates cannot wipe earlier ones (e.g. name). */
  function patchProfile(partial: Partial<BirthProfile>) {
    const next = { ...valueRef.current, ...partial };
    valueRef.current = next;
    onChange(next);
  }

  useEffect(() => {
    if (!autoFillIdentity) return;
    let previousTarget = getAnalysisIdentityTarget();
    const emptyProfile = (): BirthProfile => ({
      ...valueRef.current,
      name: '', birthDate: '', birthTime: '', birthHourBranch: undefined,
      gender: undefined, timeUnknown: undefined,
      birthPlace: '', country: '', city: '', calendarType: 'solar',
    });
    const applyIdentity = (target: AnalysisIdentityTarget | null, selected = false) => {
      // 切去親友前保留本人已填的有效生日；親友資料永不寫進本人檔。
      if (selected && previousTarget === 'self' && target === 'guest' && persistIdentity && valueRef.current.birthDate) {
        saveSelfBirthProfile(valueRef.current);
      }
      previousTarget = target;
      if (target === 'self') {
        const saved = readSelfBirthProfile();
        const canonical = saved ? null : readCanonicalBirthProfile();
        const own = saved ?? (canonical ? toUnifiedBirthProfile(canonical) : null);
        if (own) onChangeRef.current({ ...emptyProfile(), ...own });
        else if (selected) onChangeRef.current(emptyProfile());
      } else if (target === 'guest') {
        // 不依姓名判定：未填姓名也必須清空，且不刪除本人資料。
        onChangeRef.current(emptyProfile());
      }
    };
    applyIdentity(previousTarget);
    const onIdentityChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ target?: AnalysisIdentityTarget }>).detail;
      applyIdentity(detail?.target ?? getAnalysisIdentityTarget(), true);
    };
    window.addEventListener(IDENTITY_TARGET_UPDATED_EVENT, onIdentityChanged);
    return () => window.removeEventListener(IDENTITY_TARGET_UPDATED_EVENT, onIdentityChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const display = useDisplayText();
  const nameOptional = optionalFields.includes('name');
  const hourDone = hourCompletion?.done ?? isHourBranchChosen(value);
  const completed = [
    fields.name ? { id: 'name', label: '姓名', done: nameOptional || (value.name ?? '').trim().length >= 2, text: (value.name ?? '').trim().length >= 2 ? '已確認' : nameOptional ? '選填' : '待填寫' } : null,
    fields.birthDate ? { id: 'birthDate', label: '萬年曆生日', done: Boolean(value.birthDate), text: value.birthDate ? `西元 ${value.birthDate}` : '待換算' } : null,
    fields.gender ? { id: 'gender', label: '性別', done: Boolean(value.gender), text: value.gender === 'male' ? '男性' : value.gender === 'female' ? '女性' : '待選擇' } : null,
    fields.birthPlace ? { id: 'birthPlace', label: '出生地', done: Boolean(value.country && value.city), text: value.country && value.city ? `${value.country} ${value.city}` : '待填寫' } : null,
    fields.birthHourBranch ? { id: 'birthHourBranch', label: '出生時辰', done: hourDone, text: hourCompletion?.text ?? (value.timeUnknown ? '不確定' : isHourBranchChosen(value) ? '已確認' : '待選擇') } : null,
  ].filter(Boolean) as Array<{ id: string; label: string; done: boolean; text: string }>;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const submitted = valueRef.current;
        if (persistIdentity && getAnalysisIdentityTarget() === 'self') {
          saveSelfBirthProfile(submitted); // 本人資料檔案：下次選「自己」自動帶入
          saveCanonicalBirthProfile(fromUnifiedBirthProfile(submitted)); // 唯一出生資料：讓紫微那頁也能帶出來
        }
        onSubmit(submitted);
      }}
      className="mega-friendly-form space-y-4"
    >

      {fields.name && (
        <section data-field="name" className={fieldFrameClass(missing, 'name', value)}>
          <label htmlFor={nameInputId} className="block text-sm font-black text-[color:var(--text-main)]"><HomeTranslatedText text={"1. 姓名"} /><span className="ml-1 text-sm font-bold text-[color:var(--text-sub)]"><HomeTranslatedText text={nameOptional ? "（選填）" : "（必填）"} /></span> {(value.name ?? '').trim().length >= 2 && <span className="ml-2 text-green-400"><HomeTranslatedText text={"完成"} /></span>}</label>
          <p id={`${nameInputId}-hint`} className="mt-2 text-base leading-7 text-[color:var(--text-main)]"><HomeTranslatedText text={nameOptional ? "不用填也能計算；填寫只用來稱呼你。" : "請填寫姓名，至少 2 個字，才能繼續。"} /></p>
          <input
            id={nameInputId}
            aria-describedby={`${nameInputId}-hint`}
            aria-required={!nameOptional}
            value={value.name ?? ''}
            onChange={(event) => patchProfile({ name: event.target.value })}
            onBlur={(event) => patchProfile({ name: event.target.value.trim() })}
            maxLength={20}
            placeholder={display(nameOptional ? '' : '姓名')}
            className={`mt-3 w-full rounded-2xl border bg-black/25 px-4 py-4 text-base font-bold text-[color:var(--text-main)] outline-none focus:border-amber-200/60 ${hasMissing(missing, 'name') ? 'border-rose-300/70' : 'border-white/10'}`}
            autoComplete="off"
            disabled={disabled}
          />
          {hasMissing(missing, 'name') && !isFieldDone(value, 'name') && <p className="form-missing-alert"><HomeTranslatedText text={"請先填寫姓名，至少 2 個字。"} /></p>}
        </section>
      )}

      {fields.birthDate && (
        <section data-field="birthDate" className={fieldFrameClass(missing, 'birthDate', value)}>
          <label className="block text-sm font-black text-[color:var(--text-main)]"><HomeTranslatedText text={"2. 出生日期（萬年曆）"} />{value.birthDate && <span className="ml-2 text-green-400"><HomeTranslatedText text={"完成"} /></span>}</label>
          <div className="mt-4">
            <LunarBirthdayInput
              value={value.birthDate ?? ''}
              onChange={(birthDate) => patchProfile({ birthDate: birthDate.trim() })}
              accent={dateAccent}
              label={display("出生日期（萬年曆）")}
              disabled={disabled}
            />
          </div>
          {hasMissing(missing, 'birthDate') && !isFieldDone(value, 'birthDate') && <p className="form-missing-alert"><HomeTranslatedText text={"請先完成生日萬年曆推算。"} /></p>}
        </section>
      )}

      {fields.gender && (
        <section data-field="gender" className={fieldFrameClass(missing, 'gender', value)}>
          <label className="block text-sm font-black text-[color:var(--text-main)]"><HomeTranslatedText text={"3. 性別"} />{value.gender && <span className="ml-2 text-green-400"><HomeTranslatedText text={"完成"} /></span>}</label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { label: '女性', value: 'female' as const, description: '用女性的算法。' },
              { label: '男性', value: 'male' as const, description: '用男性的算法。' },
            ].map((item) => (
              <ChoiceButton key={item.value} active={value.gender === item.value} alert={hasMissing(missing, 'gender')} onClick={() => patchProfile({ gender: item.value })}>
                <span className="block text-base font-black"><HomeTranslatedText text={item.label} /></span>
                <span className="mt-1.5 block text-xs font-semibold leading-5"><HomeTranslatedText text={item.description} /></span>
              </ChoiceButton>
            ))}
          </div>
          {hasMissing(missing, 'gender') && !isFieldDone(value, 'gender') && <p className="form-missing-alert"><HomeTranslatedText text={"請點選性別，這欄還沒有確認。"} /></p>}
        </section>
      )}

      {fields.birthPlace && (
        <section data-field="birthPlace" className={fieldFrameClass(missing, 'birthPlace', value)}>
          <label className="block text-sm font-black text-[color:var(--text-main)]"><HomeTranslatedText text={"4. 出生地點"} />{value.country && value.city && <span className="ml-2 text-green-400"><HomeTranslatedText text={"完成"} /></span>}</label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input value={value.country ?? ''} onChange={(event) => { const city = valueRef.current.city ?? ''; patchProfile({ country: event.target.value, birthPlace: [event.target.value, city].filter(Boolean).join(' ') }); }} placeholder={display("國家，例如台灣")} className="rounded-2xl border border-white/10 bg-black/25 px-4 py-4 text-base font-bold text-[color:var(--text-main)] outline-none focus:border-amber-200/60" disabled={disabled} />
            <input value={value.city ?? ''} onChange={(event) => { const country = valueRef.current.country ?? ''; patchProfile({ city: event.target.value, birthPlace: [country, event.target.value].filter(Boolean).join(' ') }); }} placeholder={display("城市，例如台北")} className="rounded-2xl border border-white/10 bg-black/25 px-4 py-4 text-base font-bold text-[color:var(--text-main)] outline-none focus:border-amber-200/60" disabled={disabled} />
          </div>
          {hasMissing(missing, 'birthPlace') && !isFieldDone(value, 'birthPlace') && <p className="form-missing-alert"><HomeTranslatedText text={"請確認出生國家與城市。"} /></p>}
        </section>
      )}

      {fields.birthHourBranch && (
        <section data-field="birthHourBranch" className={fieldFrameClass(missing, 'birthHourBranch', value)}>
          <label className="block text-sm font-black text-[color:var(--text-main)]">{[fields.name, fields.birthDate, fields.gender, fields.birthPlace].filter(Boolean).length + 1}<HomeTranslatedText text={". 出生時辰"} />{hourDone && <span className="ml-2 text-green-400"><HomeTranslatedText text={"完成"} /></span>}</label>
          <HourBranchSelector
            value={value.birthHourBranch}
            unknown={value.timeUnknown}
            missing={hasMissing(missing, 'birthHourBranch')}
            requireExplicitPick={requireExplicitHourPick}
            requireKnownHour={requireKnownHour}
            copy={copy}
            onChange={(birthHourBranch) => {
              const isUnknown = birthHourBranch === 'unknown';
              patchProfile({
                birthHourBranch: isUnknown ? undefined : birthHourBranch,
                timeUnknown: isUnknown,
                birthTime: isUnknown ? '' : hourBranchToBirthTime(birthHourBranch),
              });
            }}
          />
          {afterHourPicker}
          {hasMissing(missing, 'birthHourBranch') && !hourDone && <p className="form-missing-alert"><HomeTranslatedText text={hourCompletion?.message || '請先選擇出生時辰方式。'} /></p>}
        </section>
      )}

      {/* 完成引導：全部填好 → 金色光芒 + 明確指引（資料未完成則低調提示） */}
      {/*
        2026-11-17 P1 版面位移：按下開始後「完成引導」換成低調提示、按鈕字換成運算中字樣，
        兩段高度不同；運算結束換回來時下方整段儀式卡被推動（八字 360 CLS 0.57）。
        改成兩種字樣疊在同一格（grid 同區），只切換可見度，高度從頭到尾固定。字樣與流程不變。
      */}
      {completed.every((item) => item.done) ? (
        <p className="mega-submit-guide grid" aria-live="polite" aria-hidden={hideSubmitChrome || undefined}>
          <span className={`[grid-area:1/1] ${isSubmitting ? 'invisible' : ''}`}>
            <span aria-hidden="true">✨</span><HomeTranslatedText text={"資料全部完成！點下方金色按鈕開始"} /><span className="mega-submit-guide__arrow" aria-hidden="true">⬇</span>
          </span>
          <span className={`[grid-area:1/1] self-center text-center text-xs font-semibold tracking-normal text-white/40 [text-shadow:none] ${isSubmitting ? '' : 'invisible'}`}>
            <HomeTranslatedText text={"完成上方欄位後，開始鍵會亮起金色光芒"} />
          </span>
        </p>
      ) : (
        <p className="text-center text-xs font-semibold text-white/40" aria-hidden={hideSubmitChrome || undefined}><HomeTranslatedText text={"完成上方欄位後，開始鍵會亮起金色光芒"} /></p>
      )}
      <button
        type="submit"
        disabled={disabled || isSubmitting}
        aria-hidden={hideSubmitChrome || undefined}
        tabIndex={hideSubmitChrome ? -1 : undefined}
        className={
          completed.every((item) => item.done)
            ? 'mega-submit-ready inline-flex w-full items-center justify-center gap-2 rounded-full disabled:opacity-60'
            : 'inline-flex w-full items-center justify-center rounded-full border border-amber-300/35 bg-amber-300/14 px-6 py-4 text-sm font-black text-amber-50 transition hover:border-amber-200/60 hover:bg-amber-300/20 disabled:opacity-60'
        }
      >
        <span className="grid place-items-center text-center">
          <span className={`inline-flex items-center justify-center gap-2 [grid-area:1/1] ${isSubmitting ? 'invisible' : ''}`}>
            {completed.every((item) => item.done) && <span aria-hidden="true">✨</span>}
            <span className="whitespace-nowrap" data-word-label={submitLabel}><HomeTranslatedText text={submitLabel} /></span>
          </span>
          <span className={`[grid-area:1/1] ${isSubmitting ? '' : 'invisible'}`}><HomeTranslatedText text={loadingLabel} /></span>
        </span>
      </button>

      {/* 資料填寫進度總覽：移至送出鈕下方（2026-08-11）——按下開始時直接看到哪裡沒填 */}
      <section aria-hidden={hideSubmitChrome || undefined} className="rounded-[28px] border border-amber-300/25 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.16),rgba(15,23,42,0.78)_58%,rgba(2,6,23,0.94)_100%)] p-5 shadow-[0_0_34px_rgba(251,191,36,0.12)]">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-200"><HomeTranslatedText text={"資料填寫"} /></p>
        <h2 className="mt-3 text-2xl font-black leading-8 text-amber-50"><HomeTranslatedText text={copy?.progressTitle ?? '依序完成欄位，易經才會開始運算'} /></h2>
        <div className={`mt-4 grid gap-2 ${completed.length >= 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}>
          {completed.map((item) => (
            <div key={item.id} className={`rounded-xl border px-3 py-2 text-xs font-black ${item.done ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100' : hasMissing(missing, item.id) ? 'border-rose-300/50 bg-rose-500/15 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.22)]' : 'border-white/10 bg-black/15 text-[color:var(--text-sub)]'}`}>
              <span><HomeTranslatedText text={item.done ? '已完成' : '待填寫'} /> · <HomeTranslatedText text={item.label} /></span>
              <span className="mt-1 block text-[11px] font-bold opacity-75">{item.id === 'birthPlace' && item.done ? item.text : item.id === 'birthDate' && value.birthDate ? <><HomeTranslatedText text="西元" /> {value.birthDate}</> : <HomeTranslatedText text={item.text} />}</span>
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
