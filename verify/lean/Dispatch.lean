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

theorem selectLengthPartition (xs : List Nat) :
    (select 0 xs).length + (select 1 xs).length =
      (xs.filter (fun x => x < 4)).length := by
  induction xs with
  | nil => rfl
  | cons x rest ih =>
    simp only [select, List.filter_cons, Bool.and_eq_true, beq_iff_eq,
      decide_eq_true_eq] at ih ⊢
    repeat' split
    all_goals try simp only [List.length_cons]
    all_goals omega

#print axioms selectLengthPartition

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

-- Positions distinguish overloads even when their name and mutability coincide.
namespace Indexed

structure Entry where
  pos : Nat
  name : Nat
  kind : Nat

def accepts (lane name : Nat) (e : Entry) : Bool :=
  e.name == name && e.kind / 2 == lane && e.kind < 4

def methods (lane name : Nat) (xs : List Entry) :=
  (xs.filter (accepts lane name)).map (·.pos)

def errors (xs : List Entry) :=
  (xs.filter (·.kind == 5)).map (·.pos)

def creator (lane name : Nat) (xs : List Entry) :=
  (methods lane name xs).getLast?

def action (lane name : Nat) (xs : List Entry) :=
  methods lane name xs ++ errors xs

theorem membership (lane name pos : Nat) (xs : List Entry) :
    pos ∈ methods lane name xs ↔
    ∃ e ∈ xs, (e.name = name ∧ e.kind / 2 = lane ∧ e.kind < 4) ∧ e.pos = pos := by
  simp [methods, accepts, and_assoc]

-- Concatenating ABI fragments preserves the order of each overload group,
-- but every error, including one from the first fragment, follows all methods.
theorem action_append (lane name : Nat) (xs ys : List Entry) :
    action lane name (xs ++ ys) =
      methods lane name xs ++ methods lane name ys ++ errors xs ++ errors ys := by
  simp [action, methods, errors, List.append_assoc]

theorem creator_append (lane name : Nat) (xs : List Entry) (e : Entry) :
    creator lane name (xs ++ [e]) =
      if accepts lane name e then some e.pos else creator lane name xs := by
  cases h : accepts lane name e <;> simp [creator, methods, h]

#print axioms membership
#print axioms action_append
#print axioms creator_append
end Indexed
