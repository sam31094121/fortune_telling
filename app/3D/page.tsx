import type { Metadata } from 'next';
import ModelLabMount from '@/components/model-lab/ModelLabMount';
import ClassicalTextCitation from '@/components/ClassicalTextCitation';
import { TAIJI_3D_CITATIONS } from '@/components/classical-citations';

export const metadata: Metadata = {
  title: '立體太極模型',
  description: '立體太極模型：獨立 3D 工作區，逐幀對位影片、拆解建模、逐層對照。',
  robots: { index: false, follow: false },
};

export default function ModelLabPage() {
  return (
    <>
      <ModelLabMount />
      {/* 權威古籍來源：放在 3D 工作室（100dvh）下方的頁尾，往下捲才看到，不遮 3D 操作 */}
      <ClassicalTextCitation
        tone="taiji"
        entries={TAIJI_3D_CITATIONS}
        intro="以下原文皆逐字核對自維基文庫原典，可點連結查閱。"
      />
    </>
  );
}
