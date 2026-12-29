import Dispatch

-- Restate each required theorem and its exact axioms so that deleting, weakening
-- or assuming one fails `lake build`.
example : ∀ (lane x : Nat) (xs : List Nat),
    x ∈ select lane xs ↔ x ∈ xs ∧ x / 2 = lane ∧ x < 4 := @eligible

example : ∀ (x : Nat) (xs : List Nat), x ∈ select 0 xs → x ∉ select 1 xs := @exclusive

example : ∀ (lane : Nat) (xs ys : List Nat),
    select lane (xs ++ ys) = select lane xs ++ select lane ys := @appendOrder

example : ∀ (x : Nat) (xs : List Nat), x ∈ xs → x < 4 →
    x ∈ select 0 xs ∨ x ∈ select 1 xs := @complete

example : select 1 [0,3,4,2,5] = [3,2] := witness

/-- info: 'exclusive' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms exclusive
/-- info: 'complete' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms complete
/-- info: 'eligible' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms eligible
/-- info: 'appendOrder' depends on axioms: [propext] -/
#guard_msgs in #print axioms appendOrder
/-- info: 'witness' does not depend on any axioms -/
#guard_msgs in #print axioms witness
