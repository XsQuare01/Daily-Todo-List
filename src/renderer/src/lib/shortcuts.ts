// 표시용 단축키 라벨. 실제 등록은 메인 프로세스(src/main/index.ts의 globalShortcut.register)에 있다.
// 한쪽을 바꾸면 반드시 다른 쪽도 맞출 것 — 두 곳이 어긋나면 도움말이 잘못된 키를 안내한다.
export const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'Ctrl+Shift+M', label: '데스크톱 화면 열기' },
  { keys: 'Ctrl+Shift+N', label: '빠른 추가 (팝업)' },
  { keys: 'Ctrl+Shift+D', label: '위젯 표시 / 숨김' },
]

export const TRAY_TIPS: string[] = [
  '트레이 아이콘 좌클릭 = 팝업 열기 / 닫기',
  '트레이 아이콘 우클릭 = 메뉴 (위젯·데스크톱·자동 실행)',
  '왼쪽 보기에서 오늘/전체/중요/완료/태그 전환',
  '"오늘/날짜" 보기에서 ‹ › 로 지난 날짜의 기록 확인',
]
