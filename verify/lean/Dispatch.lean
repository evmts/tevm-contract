-- 0 pure, 1 view, 2 nonpayable, 3 payable, 4 event, 5 error.
def select (lane : Nat) (xs : List Nat) :=
  xs.filter fun x => x / 2 == lane && x < 4

theorem eligible (lane x : Nat) (xs : List Nat) :
    x ∈ select lane xs ↔ x ∈ xs ∧ x / 2 = lane ∧ x < 4 := by
  simp [select]

theorem exclusive (x : Nat) (xs : List Nat) (h : x ∈ select 0 xs) :
    x ∉ select 1 xs := by
  rw [eligible] at h ⊢
  omega

theorem appendOrder (lane : Nat) (xs ys : List Nat) :
    select lane (xs ++ ys) = select lane xs ++ select lane ys := by
  simp [select]

theorem complete (x : Nat) (xs : List Nat) (h : x ∈ xs) (f : x < 4) :
    x ∈ select 0 xs ∨ x ∈ select 1 xs := by
  simp only [eligible, h, f, true_and, and_true]
  omega

theorem witness : select 1 [0,3,4,2,5] = [3,2] := by decide
#print axioms exclusive
#print axioms complete
#print axioms eligible
#print axioms appendOrder
#print axioms witness

theorem unsupportedLane (lane : Nat) (xs : List Nat) (h : 2 ≤ lane) :
    select lane xs = [] := by
  cases hs : select lane xs with
  | nil => rfl
  | cons x rest =>
    have hx : x ∈ select lane xs := by rw [hs]; exact .head _
    rw [eligible] at hx
    omega

#print axioms unsupportedLane

-- The outer option records whether an address key exists. An own key with
-- undefined value (some none) would clear a caller's existing selection.
def eventAddress (binding : Option Nat) : Option (Option (List Nat)) :=
  binding.map fun address => some [address]

def spreadAddress (prior : Option (List Nat)) (field : Option (Option (List Nat))) :=
  field.getD prior

theorem unbound_preserves_selection (prior : Option (List Nat)) :
    spreadAddress prior (eventAddress none) = prior := by rfl

theorem bound_selects_emitter (prior : Option (List Nat)) (address : Nat) :
    spreadAddress prior (eventAddress (some address)) = some [address] := by rfl

theorem never_emits_undefined (binding : Option Nat) :
    eventAddress binding ≠ some none := by
  cases binding <;> simp [eventAddress]

#print axioms unbound_preserves_selection
#print axioms bound_selects_emitter
#print axioms never_emits_undefined
