import { BOARD_COLS, BOARD_ROWS, type ActivePiece, type BoardGrid } from '../types/tetris'

export const isValidMove = (board: BoardGrid, piece: ActivePiece['piece'], targetRow: number, targetCol: number): boolean => {
  return piece.shape.every((row, r) => {
    return row.every((filled, c) => {
      const newRow = targetRow + r
      const newCol = targetCol + c

      if (!filled)
        return true
      if (newCol < 0 || newCol >= BOARD_COLS)
        return false
      if (newRow >= BOARD_ROWS)
        return false
      if (newRow >= 0 && board[newRow][newCol] !== null)
        return false
      return true
    })
  })
}

export const rotateMatrix = (matrix: number[][]): number[][] => {
  return matrix[0].map((_, colIndex) =>
    matrix.map((row) => row[colIndex]).reverse()
  )
}

export const getHardDropRow = (board: BoardGrid, piece: ActivePiece['piece'], currentRow: number, currentCol: number) : number => {
  let targetRow = currentRow
  while(isValidMove(board, piece, targetRow+1, currentCol)) {
    targetRow++;
  }
  return targetRow
}

export const clearLines = (board: BoardGrid): { newBoard: BoardGrid; linesCleared: number } => {
  const remainingRows = board.filter((row) => row.some((cell) => cell === null))
  const linesCleared = BOARD_ROWS - remainingRows.length
  const emptyRows = Array.from({ length: linesCleared }, () => Array(BOARD_COLS).fill(null))

  return {
    newBoard: [...emptyRows, ...remainingRows],
    linesCleared
  }
}