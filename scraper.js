import puppeteer from 'puppeteer-extra'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'
import XLSX from 'xlsx'

puppeteer.use(StealthPlugin())

async function waitForTimeout(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function saveRoomsToExcel(roomsResult, filePath) {
  // Criar um array que vai receber todas as linhas da planilha
  const rows = []

  // Adicionar cabeçalho
  rows.push([
    'Página',
    'Título',
    'Console',
    'Downloads',
    'Estrelas',
    'Tamanho',
    'Hack',
    'Tradução de fãs',
  ])

  // Iterar sobre cada página
  for (const pageData of roomsResult) {
    const pageNumber = pageData.page

    for (const room of pageData.roomsData) {
      rows.push([
        pageNumber,
        room.title,
        room.console,
        room.downloads,
        room.stars,
        room.roomSize,
        room.hack ? 'SIM' : 'NÃO',
        room.fanTranslation ? 'SIM' : 'NÃO',
      ])
    }
  }

  // Criar a planilha
  const worksheet = XLSX.utils.aoa_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rooms')

  // Salvar no arquivo
  XLSX.writeFile(workbook, filePath)
  console.log(`Arquivo salvo em: ${filePath}`)
}

async function parseRooms(dataArray) {
  return dataArray.map((entry) => {
    const parts = entry.split('\n').map((p) => p.trim())

    let title, consoleName, downloads, stars, roomSize
    let hack = false
    let fanTranslation = false

    if (parts[0] === 'HACK') {
      hack = true
      title = parts[1] // Nome do jogo
      ;[consoleName, downloads, stars, roomSize] = parts.slice(2)
    } else if (parts[0] === 'FAN TRANSLATION') {
      fanTranslation = true
      title = parts[1] // Nome do jogo
      ;[consoleName, downloads, stars, roomSize] = parts.slice(2)
    } else {
      title = parts[0]
      ;[consoleName, downloads, stars, roomSize] = parts.slice(1)
    }

    return {
      title,
      console: consoleName,
      downloads,
      stars,
      roomSize,
      hack,
      fanTranslation,
    }
  })
}

const browser = await puppeteer.launch()
const page = await browser.newPage()
await page.setViewport({ width: 1080, height: 1024 })

const roomsResult = []
const FIRST_PAGE = 251
const LAST_PAGE = 328 // 328 no máximo

for (let currentPage = FIRST_PAGE; currentPage <= LAST_PAGE; currentPage++) {
  console.log(
    'Aguarde. Coletando dados da página:',
    currentPage,
    'de',
    LAST_PAGE
  )

  try {
    await page.goto(
      `https://romsfun.com/roms/playstation/page/${currentPage}/`,
      {
        waitUntil: 'domcontentloaded',
      }
    )

    const dataScrapedOfCurrentPage = await page.$$eval(
      '.archive-container',
      (elements) => elements.map((el) => el.innerText)
    )

    const roomsOfCurrentPage = await parseRooms(dataScrapedOfCurrentPage)

    roomsResult.push({ page: currentPage, roomsData: roomsOfCurrentPage })
  } catch (error) {
    console.log('Erro na página:', currentPage)
  }
}

await browser.close()

await saveRoomsToExcel(roomsResult, './rooms.xlsx')
