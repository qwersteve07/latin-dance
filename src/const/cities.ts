export const citiesList = [
    {
        id: 'taipei',
        name: '台北',
        nameEn: 'Taipei',
    },
    {
        id: 'taoyuan',
        name: '桃園',
        nameEn: 'Taoyuan',
    },
    {
        id: 'taichung',
        name: '台中',
        nameEn: 'Taichung',
    },
    {
        id: 'south-taiwan', // includes kaohsiung / tainan / pingtung
        name: '南台灣',
        nameEn: 'South Taiwan',
    }
]

// 場地實際所在的城市。citiesList 是頁面上的地區分類（南台灣會合併），
// 自填地址時要選的是這份比較細的城市清單。
export const areaList = [
    { id: 'taipei', name: '台北' },
    { id: 'taoyuan', name: '桃園' },
    { id: 'taichung', name: '台中' },
    { id: 'tainan', name: '台南' },
    { id: 'kaohsiung', name: '高雄' },
    { id: 'pingtung', name: '屏東' },
]

export const southTaiwanCities = ['kaohsiung', 'tainan' , 'pingtung']

// 網站內容（workshop、文章、指引、其他資訊）可設定的地區：'all' 代表全部地區都顯示
export const contentCityList = [
    { id: 'all', name: '全部地區' },
    ...areaList,
]

/** 內容的地區（itemCity）是否要顯示在目前選擇的地區（currentCity，可能是 south-taiwan） */
export const matchesCity = (itemCity: string | undefined, currentCity: string) => {
    if (!itemCity || itemCity === 'all') return true
    if (currentCity === 'south-taiwan') return southTaiwanCities.includes(itemCity)
    return itemCity === currentCity
}

// 內容會依城市不同的頁面：這些頁面的網址會帶 ?city=，分享出去對方就會看到同一個地區
export const cityPages = ['/', '/calendar', '/classes', '/organizers', '/others']

export const isCityId = (value: unknown): value is string =>
    typeof value === 'string' && citiesList.some(city => city.id === value)
