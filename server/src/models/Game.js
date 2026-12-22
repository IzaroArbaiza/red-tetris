import { Piece } from './Piece.js'
import { Player } from './Player.js'

export class Game {
	constructor(name) {
		this.name = name
		this.players = new Map()	//For shocketId -> Player
		this.pieces = []			//Piece sequence (could change)
		this.status = 'waiting'		//waiting || playing || finished
		this.maxPlayers = 5
	}

	isNameTaken(playerName) {
		const players = Array.from(this.players.values())
		for(let i = 0; i < players.length; i++) {
			const actualPlayer = players[i];
			if(actualPlayer.name.toLowerCase() === playerName.toLowerCase()) {
				return true
			}
		}
		return false
	}

	addPlayer(socketId, name) {
		const isHost = this.players.size === 0	//If room has only player, it's the host
		const newPlayer = new Player(socketId, name, isHost)
		this.players.set(socketId, newPlayer)
		return newPlayer
	}

	removePlayer(socketId) {
		const playerToRemove = this.players.get(socketId)
		if(!playerToRemove)
			return null
		this.players.delete(socketId)

		//If host leaves and are still players, next one gots host of room
		if(playerToRemove && playerToRemove.isHost && this.players.size > 0) {
			const nextPlayer = this.players.values().next().value
			nextPlayer.isHost  = true
		}
		return playerToRemove
	}
	
	isFull() {
		return this.players.size >= this.maxPlayers
	}

	addMorePieces(count = 10) {
		for(let i = 0; i < count; i++) {
			this.pieces.push(Piece.getRandomPiece())
		}
	}

	getPieces(startIndex, count = 5) {
		while(this.pieces.length < startIndex + count) {
			this.addMorePieces(10)
		}
		return this.pieces.slice(startIndex, startIndex + count)
	}

	getAlivePlayers() {
		return Array.from(this.players.values()).filter((player) => !player.lost)
	}

	//Multiplayer ends when only one player (or none) is still alive
	//Solo game ends when that player loses
	shouldFinish() {
		if(this.status !== 'playing')
			return false
		const alive = this.getAlivePlayers().length
		return this.startedWithPlayers > 1 ? alive <= 1 : alive === 0
	}

	finish() {
		this.status = 'finished'
	}

	start() {
		this.status = 'playing'
		this.startedWithPlayers = this.players.size
		this.players.forEach((player) => {
			player.lost = false
		})
		this.pieces = []
		this.addMorePieces(20)		//Starting 20 pieces
	}

	reset() {
		this.status = 'waiting'
		this.pieces = []
	}
}
