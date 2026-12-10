// 新增活動時排在「常用」的主辦單位（organizer id），依城市分組。
// 主辦單位資料來自後端 API，所以常用名單另外寫在前端；其他主辦單位用搜尋或依地區瀏覽。
export const commonOrganizers: Record<string, string[]> = {
  kaohsiung: ["salsa6", "salsa_pier", "salsaton", "hustlehustlekh"],
  tainan: ["tainanlatin", "bailamore", "mex-cafe"],
};
