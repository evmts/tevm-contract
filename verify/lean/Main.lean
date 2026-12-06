import Dispatch

def main (args : List String) : IO Unit := do
  for line in (← IO.FS.lines args.head!) do
    let xs := line.toList.map fun c => c.toNat - 48
    let render := fun (ys : List Nat) => String.join (ys.map toString)
    IO.println (String.intercalate ":" [render (select 0 xs), render (select 1 xs),
      render (xs.filter (· == 4)), render (xs.filter (· == 5))])
