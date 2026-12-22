import type { ActivePiece, BoardGrid } from '../types/tetris'

export type GameResult = 'won' | 'lost' | null

interface ResultPlayer {
  name: string
  lost?: boolean
}

interface GameResultParams {
  players: ResultPlayer[]
  playerName: string
  hasLost: boolean
  startedWithOpponents: boolean
}

// true si la pieza toca la parte de arriba del tablero:
// - al aparecer choca con bloques ya fijados (no cabe), o
// - al fijarse le queda algun bloque por encima de la fila 0
export const hasReachedTop = (board: BoardGrid, active: ActivePiece): boolean =>
  active.piece.shape.some((shapeRow, r) =>
    shapeRow.some((filled, c) => {
      if (!filled) return false
      const row = active.row + r
      const col = active.col + c
      return row < 0 || (board[row]?.[col] ?? null) !== null
    }),
  )

// Pierdes: tu pieza toca arriba (jugando solo o en multijugador)
// Ganas: la partida empezo con al menos otro jugador y eres el ultimo que no ha perdido
// (los rivales que se desconectan cuentan como eliminados)
export const getGameResult = ({
  players,
  playerName,
  hasLost,
  startedWithOpponents,
}: GameResultParams): GameResult => {
  const me = players.find((player) => player.name === playerName)
  if (hasLost || me?.lost) return 'lost'
  if (!startedWithOpponents) return null

  const someOpponentAlive = players.some((player) => player.name !== playerName && !player.lost)
  return someOpponentAlive ? null : 'won'
}
