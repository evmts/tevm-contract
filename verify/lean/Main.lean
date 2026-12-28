import Dispatch

-- Each letter encodes a name and kind. Emit one numeric array per creator
-- containing its name, metadata position and complete action ABI positions.
def groups (lane : Nat) (xs : List Indexed.Entry) : List (List Nat) :=
  let entries := xs.filter fun e => e.kind < 4 && e.kind / 2 == lane
  let names := (entries.map (·.name)).eraseDups
  names.filterMap fun name => do
    let last ← Indexed.creator lane name xs
    return name :: last :: Indexed.action lane name xs

-- Each emitted row uses the final overload for metadata, but retains all
-- matching positions in ABI order, followed by every error position.
theorem groups_sound (lane : Nat) (xs : List Indexed.Entry) (row : List Nat)
    (h : row ∈ groups lane xs) :
    ∃ name last, (Indexed.methods lane name xs).getLast? = some last ∧
      row = name :: last :: (Indexed.methods lane name xs ++ Indexed.errors xs) := by
  unfold groups at h
  obtain ⟨name, _, emit⟩ := List.mem_filterMap.mp h
  cases hc : Indexed.creator lane name xs with
  | none => simp [hc] at emit
  | some last =>
    refine ⟨name, last, hc, ?_⟩
    simp [hc] at emit
    exact emit.symm

theorem groups_interleaved_overloads :
    groups 0 [
      ⟨0, 9, 5⟩, ⟨1, 7, 0⟩, ⟨2, 8, 5⟩,
      ⟨3, 7, 1⟩, ⟨4, 7, 2⟩, ⟨5, 6, 5⟩
    ] = [[7, 3, 1, 3, 0, 2, 5]] := by decide

#print axioms groups_sound
#print axioms groups_interleaved_overloads

def indexedRow (line : String) : String :=
  let xs := line.toList.zipIdx.map fun (c, i) =>
    let code := c.toNat - 'A'.toNat
    Indexed.Entry.mk i (code / 6) (code % 6)
  toString [groups 0 xs, groups 1 xs]

def main (args : List String) : IO Unit := do
  for line in (← IO.FS.lines args.head!) do
    if args.drop 1 == ["indexed"] then
      IO.println (indexedRow line)
      continue
    let xs := line.toList.map fun c => c.toNat - 48
    let render := fun (ys : List Nat) => String.join (ys.map toString)
    IO.println (String.intercalate ":" [render (select 0 xs), render (select 1 xs),
      render (xs.filter (· == 4)), render (xs.filter (· == 5))])
