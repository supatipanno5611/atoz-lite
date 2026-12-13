import type { TranslationKey } from './en';

export const ko: Record<TranslationKey, string> = {
    'command.openWorkFile': '작업 노트 열기',
    'command.deleteLine': '현재 행 삭제',
    'command.copy': '선택 영역 또는 현재 행 복사',
    'command.cut': '선택 영역 또는 현재 행 잘라내기',
    'settings.work.path.name': '작업 노트 경로',
    'settings.work.path.desc': '작업 노트 명령에서 사용할 보관소 기준 경로입니다.',
    'settings.work.path.placeholder': '예: work.md',
    'work.fileNotFound': '파일을 찾을 수 없습니다: {{path}}',
    'work.openFailed': '작업 노트를 열지 못했습니다.',
};
