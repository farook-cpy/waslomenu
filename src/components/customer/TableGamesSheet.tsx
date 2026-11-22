import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '../ui/button';

type GameTab = 'tictactoe' | 'sudoku';
type Player = 'X' | 'O' | null;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Player[]): Player | 'draw' | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every((cell) => cell !== null) ? 'draw' : null;
}

function pickCpuMove(board: Player[]): number {
  const empty = board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  // Win if possible, else block X, else take center/random
  for (const target of ['O', 'X'] as const) {
    for (const idx of empty) {
      const copy = [...board];
      copy[idx] = target;
      if (checkWinner(copy) === target) return idx;
    }
  }
  if (board[4] === null) return 4;
  return empty[Math.floor(Math.random() * empty.length)];
}

// Fast curated 4x4 Sudoku puzzles (zero generation lag)
const SUDOKU_PUZZLES: { puzzle: number[]; solution: number[] }[] = [
  {
    puzzle: [1, 0, 0, 4, 0, 4, 1, 0, 0, 1, 4, 0, 4, 0, 0, 1],
    solution: [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1],
  },
  {
    puzzle: [0, 3, 0, 1, 1, 0, 3, 0, 0, 1, 0, 3, 3, 0, 1, 0],
    solution: [2, 3, 4, 1, 1, 4, 3, 2, 4, 1, 2, 3, 3, 2, 1, 4],
  },
  {
    puzzle: [4, 0, 2, 0, 0, 2, 0, 4, 2, 0, 4, 0, 0, 4, 0, 2],
    solution: [4, 1, 2, 3, 3, 2, 1, 4, 2, 3, 4, 1, 1, 4, 3, 2],
  },
];

export const TableGamesSheet: React.FC = () => {
  const [gameTab, setGameTab] = useState<GameTab>('tictactoe');

  // Tic-Tac-Toe state
  const [vsCpu, setVsCpu] = useState(true);
  const [board, setBoard] = useState<Player[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');

  const tttResult = useMemo(() => checkWinner(board), [board]);

  const handleTttTap = (idx: number) => {
    if (board[idx] || tttResult) return;
    const next = [...board];
    next[idx] = turn;
    setBoard(next);

    const outcome = checkWinner(next);
    if (outcome) return;

    if (vsCpu) {
      const cpuIdx = pickCpuMove(next);
      if (cpuIdx !== -1) {
        next[cpuIdx] = 'O';
        setBoard([...next]);
      }
      setTurn('X');
    } else {
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  const resetTtt = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  // Mini Sudoku state
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const currentSudoku = SUDOKU_PUZZLES[puzzleIndex];
  const [grid, setGrid] = useState<number[]>(() => [...currentSudoku.puzzle]);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);

  const isSudokuSolved = useMemo(
    () => grid.every((val, i) => val === currentSudoku.solution[i]),
    [grid, currentSudoku]
  );

  const handleNumberPick = (num: number) => {
    if (selectedCell === null) return;
    if (currentSudoku.puzzle[selectedCell] !== 0) return;
    setGrid((prev) => prev.map((v, i) => (i === selectedCell ? num : v)));
  };

  const nextSudoku = () => {
    const nextIdx = (puzzleIndex + 1) % SUDOKU_PUZZLES.length;
    setPuzzleIndex(nextIdx);
    setGrid([...SUDOKU_PUZZLES[nextIdx].puzzle]);
    setSelectedCell(null);
  };

  return (
    <div className="mt-4 space-y-4">
      {/* iOS Segmented Control */}
      <div className="grid grid-cols-2 rounded-2xl bg-[#EFEFE9] p-1 dark:bg-[#0B0C0E]">
        {(
          [
            ['tictactoe', 'Tic-Tac-Toe'],
            ['sudoku', 'Mini Sudoku'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setGameTab(id)}
            className={`rounded-xl py-2 text-[14px] font-bold transition-colors ${
              gameTab === id
                ? 'bg-[#FFFFFF] text-[#0F172A] shadow-sm dark:bg-[#131519] dark:text-[#F8FAFC]'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {gameTab === 'tictactoe' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setVsCpu(true);
                  resetTtt();
                }}
                className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                  vsCpu
                    ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                    : 'bg-[#EFEFE9] text-[#64748B] dark:bg-[#0B0C0E]'
                }`}
              >
                Vs Bot
              </button>
              <button
                type="button"
                onClick={() => {
                  setVsCpu(false);
                  resetTtt();
                }}
                className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                  !vsCpu
                    ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                    : 'bg-[#EFEFE9] text-[#64748B] dark:bg-[#0B0C0E]'
                }`}
              >
                2 Players
              </button>
            </div>

            <button
              type="button"
              onClick={resetTtt}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#64748B] hover:text-[#0F172A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Game
            </button>
          </div>

          <div className="mx-auto grid max-w-[264px] grid-cols-3 gap-2.5">
            {board.map((cell, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleTttTap(idx)}
                className="tactile-btn flex aspect-square items-center justify-center rounded-2xl bg-[#EFEFE9] font-display text-3xl font-extrabold text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]"
              >
                {cell}
              </button>
            ))}
          </div>

          <p className="text-center font-display text-[16px] font-bold">
            {tttResult === 'draw'
              ? "It's a tie!"
              : tttResult
                ? `${tttResult} wins!`
                : vsCpu
                  ? 'Your turn (X)'
                  : `Player ${turn}'s turn`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Fill 1–4 in every row, column &amp; 2×2 box
            </p>
            <Button variant="outline" size="sm" onClick={nextSudoku}>
              New Puzzle
            </Button>
          </div>

          <div className="mx-auto grid max-w-[264px] grid-cols-4 gap-1.5 rounded-2xl bg-[#E5E5DF] p-2 dark:bg-[#242832]">
            {grid.map((val, idx) => {
              const isGiven = currentSudoku.puzzle[idx] !== 0;
              const isSelected = selectedCell === idx;
              const isWrong =
                val !== 0 && !isGiven && val !== currentSudoku.solution[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => !isGiven && setSelectedCell(idx)}
                  className={`flex aspect-square items-center justify-center rounded-xl font-display text-xl font-extrabold transition-colors ${
                    isSelected
                      ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#B8FF00] dark:text-[#09090B]'
                      : isGiven
                        ? 'bg-[#FFFFFF] text-[#0F172A] dark:bg-[#131519] dark:text-[#F8FAFC]'
                        : isWrong
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                          : 'bg-[#FAF8F5] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
                  }`}
                >
                  {val === 0 ? '' : val}
                </button>
              );
            })}
          </div>

          {/* Number Pad */}
          <div className="mx-auto grid max-w-[264px] grid-cols-5 gap-2">
            {[1, 2, 3, 4].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleNumberPick(num)}
                className="tactile-btn flex h-11 items-center justify-center rounded-xl bg-[#EFEFE9] font-display text-lg font-bold dark:bg-[#0B0C0E]"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNumberPick(0)}
              className="tactile-btn flex h-11 items-center justify-center rounded-xl bg-[#EFEFE9] text-[13px] font-bold text-[#64748B] dark:bg-[#0B0C0E]"
            >
              Clear
            </button>
          </div>

          {isSudokuSolved && (
            <div className="rounded-2xl bg-[#09090B] p-3 text-center font-display text-[15px] font-bold text-[#B8FF00]">
              Puzzle Solved! Nicely done.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
