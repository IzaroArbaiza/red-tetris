import { useState } from 'react'
import { Dialog } from 'primereact/dialog'
import { Button } from 'primereact/button'
import type { GameResult } from '../../game/result'
import '../../styles/game-result.scss'

interface GameResultDialogProps {
  result: GameResult
  // true si aun quedan rivales jugando (solo tiene sentido cuando has perdido)
  canKeepWatching: boolean
  onLeave: () => void
}

function GameResultDialog({ result, canKeepWatching, onLeave }: GameResultDialogProps) {
  const [dismissed, setDismissed] = useState(false)
  const isWinner = result === 'won'

  return (
    <Dialog
      visible={result !== null && !dismissed}
      onHide={() => setDismissed(true)}
      modal
      showHeader={false}
      closable={false}
      draggable={false}
      resizable={false}
      className={`game-result ${isWinner ? 'game-result-won' : 'game-result-lost'}`}
    >
      <div className="game-result-content">
        <i className={`pi ${isWinner ? 'pi-trophy' : 'pi-times-circle'} game-result-icon`} />
        <h2 className="game-result-title">{isWinner ? '¡Has ganado!' : 'Has perdido'}</h2>
        <p className="game-result-message">
          {isWinner
            ? 'Eres el último jugador en pie.'
            : 'Tus piezas han llegado a la parte de arriba del tablero.'}
        </p>
        <div className="game-result-actions">
          {!isWinner && canKeepWatching && (
            <Button label="Ver partida" severity="secondary" outlined onClick={() => setDismissed(true)} />
          )}
          <Button label="Salir" onClick={onLeave} />
        </div>
      </div>
    </Dialog>
  )
}

export default GameResultDialog
