import { useCallback, useEffect, useLayoutEffect, useState, useRef } from 'react'
import { Button } from 'primereact/button'
import Board from '../components/Board/Board'
import NextPiece from '../components/NextPiece/NextPiece'
import Spectrum from '../components/Spectrum/Spectrum'
import GameResultDialog from '../components/GameResult/GameResultDialog'
import { createEmptyBoard } from '../game/board'
import { mergePiece, pieceToPreview, spawnPiece } from '../game/piece'
import { getGameResult } from '../game/result'
import { clearLines, getHardDropRow, isValidMove, rotateMatrix } from '../game/engine'
import { socket } from '../services/socket'
import { BOARD_COLS, type ActivePiece, type OpponentSpectrum, type PieceData } from '../types/tetris'
import type { PlayerData } from './Room'
import '../styles/game.scss'

const MAX_OPPONENTS = 4
const OPPONENTS_PER_SIDE = MAX_OPPONENTS / 2
const PIECES_BUFFER = 5

function buildOpponents(players: PlayerData[], playerName: string): OpponentSpectrum[] {
  return players
    .filter((player) => player.name !== playerName)
    .slice(0, MAX_OPPONENTS)
    .map((player) => ({
      playerName: player.name,
      isHost: player.isHost,
      isEliminated: player.lost ?? false,
      columnHeights: player.spectrum ?? Array<number>(BOARD_COLS).fill(0),
    }))
}

interface GameProps {
  roomName: string
  playerName: string
  players: PlayerData[]
  pieces: PieceData[]
  onLeaveGame: () => void
}

function Game({ roomName, playerName, players, pieces, onLeaveGame }: GameProps) {
  const [startedWithOpponents] = useState(() => players.some((player) => player.name !== playerName))
  const [board, setBoard] = useState(createEmptyBoard)
  const [pieceIndex, setPieceIndex] = useState(0)
  const [isGameOver, setIsGameOver] = useState(false)
  const [activePiece, setActivePiece] = useState<ActivePiece | null>(() => pieces[0] ? spawnPiece(pieces[0]) : null)
  const nextPiece = pieceToPreview(pieces[pieceIndex + 1])
  const result = getGameResult({ players, playerName, hasLost: isGameOver, startedWithOpponents })
  const someOpponentAlive = players.some((player) => player.name !== playerName && !player.lost)
  const lockPiece = useCallback(
    (pieceToLock: ActivePiece) => {
      setActivePiece(null)
      const merged = mergePiece(board, pieceToLock)
      const { newBoard } = clearLines(merged) // TODO: usar linesCleared para las penalizaciones
      const nextIndex = pieceIndex+1

      setBoard(newBoard)
      setPieceIndex(nextIndex)

      if (pieces.length > 0 && nextIndex + PIECES_BUFFER >= pieces.length) {
        socket.emit('requestPieces', { room: roomName, startIndex: pieces.length })
      }

      setTimeout(() => {
        if (pieces[nextIndex]) {
          const nextActive = spawnPiece(pieces[nextIndex])
          if (isValidMove(newBoard, nextActive.piece, nextActive.row, nextActive.col)) {
            setActivePiece(nextActive)
          } else {
            setActivePiece(null)
            setIsGameOver(true)
            pressedKeysRef.current.clear()
            socket.emit('gameOver', { room: roomName })
          }
        }
      })
    }, [board, pieceIndex, pieces, roomName]
  )
  const activePieceRef = useRef<ActivePiece | null>(activePiece)
  const boardRef = useRef(board)
  const lockPieceRef = useRef(lockPiece)
  // Los timers y listeners leen siempre el ultimo estado a traves de estos refs
  useLayoutEffect(() => {
    activePieceRef.current = activePiece
    boardRef.current = board
    lockPieceRef.current = lockPiece
  })
  const pressedKeysRef = useRef<Set<string>>(new Set())
  // La partida se para en cuanto hay resultado (has perdido o eres el ultimo en pie)
  const isFinishedRef = useRef(false)
  useEffect(() => {
    isFinishedRef.current = result !== null
    if (result !== null)
      pressedKeysRef.current.clear()
  }, [result])

  useEffect(() => {
    let gravityTimerId: number
    const tick = () => {
      if (isFinishedRef.current)
        return
      const current = activePieceRef.current
      const currentBoard = boardRef.current
      if (current) {
        if (isValidMove(currentBoard, current.piece, current.row+1, current.col)) {
          setActivePiece((prev) => (prev ? { ...prev, row: prev.row+1 } : null))
        } else {
          lockPieceRef.current(current)
        }
      }
      const nextDelay = pressedKeysRef.current.has('ArrowDown') ? 80 : 1000
      gravityTimerId = window.setTimeout(tick, nextDelay)
    }
    gravityTimerId = window.setTimeout(tick, 1000)

    const moveTimerId = window.setInterval(() => {
      const current = activePieceRef.current
      const currentBoard = boardRef.current

      if (!current || isFinishedRef.current)
        return
      if (!isValidMove(currentBoard, current.piece, current.row+1, current.col))
        return
      if (pressedKeysRef.current.has('ArrowLeft')) {
        if (isValidMove(currentBoard, current.piece, current.row, current.col-1)) {
          setActivePiece((prev) => (prev ? { ...prev, col: prev.col-1 } : null))
        }
      } else if (pressedKeysRef.current.has('ArrowRight')) {
        if (isValidMove(currentBoard, current.piece, current.row, current.col+1)) {
          setActivePiece((prev) => (prev ? { ...prev, col: prev.col+1 } : null))
        }
      }
    }, 100)

    const handleKeyDown = (e: KeyboardEvent) => {
      const current = activePieceRef.current
      const currentBoard = boardRef.current
      
      if (!current || isFinishedRef.current)
        return
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
      }
      const isFirstPress = !pressedKeysRef.current.has(e.key)
      pressedKeysRef.current.add(e.key)
      if (!isFirstPress)
        return
      if (e.key === 'ArrowDown') {
        if (isValidMove(currentBoard, current.piece, current.row+1, current.col)) {
          setActivePiece((prev) => (prev ? { ...prev, row: prev.row+1 } : null))
        }
        return
      }
      if (!isValidMove(currentBoard, current.piece, current.row+1, current.col))
        return
      
      if (e.key === 'ArrowLeft') {
        if (isValidMove(currentBoard, current.piece, current.row, current.col - 1)) {
          setActivePiece((prev) => (prev ? { ...prev, col: prev.col-1 } : null))
        }
      } else if (e.key === 'ArrowRight') {
        if (isValidMove(currentBoard, current.piece, current.row, current.col + 1)) {
          setActivePiece((prev) => (prev ? { ...prev, col: prev.col+1 } : null))
        }
      } else if (e.key === 'ArrowUp') {
        const rotatedShape = rotateMatrix(current.piece.shape)
        const rotatedPiece = { ...current.piece, shape: rotatedShape }
        let targetRow = current.row
        const hasBlockAbove = rotatedShape.some((row, r) =>
          row.some((filled) => filled && targetRow + r < 0)
        )
        if (hasBlockAbove) {
          const firstFilledRow = rotatedShape.findIndex((row) => row.some(Boolean))
          targetRow = -firstFilledRow
        }
        if (isValidMove(currentBoard, rotatedPiece, targetRow, current.col)) {
          setActivePiece((prev) =>prev ? { ...prev, piece: rotatedPiece, row: targetRow } : null)
        }
      } else if (e.key === ' ') {
        e.preventDefault()
        const dropRow = getHardDropRow(currentBoard, current.piece, current.row, current.col)
        lockPieceRef.current({ ...current, row: dropRow })
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.key)
    }
    
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    
    return () => {
      window.clearTimeout(gravityTimerId)
      window.clearInterval(moveTimerId)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  const opponents = buildOpponents(players, playerName)
  const leftOpponents = opponents.slice(0, OPPONENTS_PER_SIDE)
  const rightOpponents = opponents.slice(OPPONENTS_PER_SIDE)

  return (
    <section id="game">
      <header className="game-header">
        <h1>Sala: {roomName}</h1>
        <Button label="Salir" onClick={onLeaveGame} severity="secondary" />
      </header>
      <div className="game-layout">
        <aside className="game-opponents game-opponents-left">
          {leftOpponents.map((opponent) => (
            <Spectrum key={opponent.playerName} opponent={opponent} />
          ))}
        </aside>
        <div className="game-main">
          <Board grid={mergePiece(board, activePiece)} />
          <div className="game-main-info">
            <span className="game-player-name">{playerName}</span>
            <NextPiece grid={nextPiece} />
          </div>
        </div>
        <aside className="game-opponents game-opponents-right">
          {rightOpponents.map((opponent) => (
            <Spectrum key={opponent.playerName} opponent={opponent} />
          ))}
        </aside>
      </div>

      <GameResultDialog
        result={result}
        canKeepWatching={result === 'lost' && someOpponentAlive}
        onLeave={onLeaveGame}
      />
    </section>
  )
}

export default Game
