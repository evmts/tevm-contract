import Dispatch

-- Each letter encodes a name and kind. Emit one numeric array per creator
-- containing its name, metadata position and complete action ABI positions.
def groups (lane : Nat) (xs : List Indexed.Entry) : List (List Nat) :=
  let entries := xs.filter fun e => e.kind < 4 && e.kind / 2 == lane
  let names := (entries.map (·.name)).eraseDups
  names.filterMap fun name => do
    let last ← Indexed.creator lane name xs
    return name :: last :: Indexed.action lane name xs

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
