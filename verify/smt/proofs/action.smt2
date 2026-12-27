; functionActions: a call ABI is [...overloads, ...errors]. Model items by
; their source partition and original index, even for identical declarations.
(set-logic QF_LIA)
(declare-const methods Int)
(declare-const errors Int)
(declare-const i Int)
(declare-const j Int)
(declare-const nextMethods Int)
(assert (and (> methods 0) (>= errors 0) (> nextMethods methods)))
(define-fun valid ((k Int)) Bool (and (>= k 0) (< k (+ methods errors))))
(define-fun isError ((count Int) (k Int)) Bool (>= k count))
(define-fun source ((count Int) (k Int)) Int
  (ite (isError count k) (- k count) k))
(define-fun relocate ((k Int)) Int
  (ite (isError methods k) (+ k (- nextMethods methods)) k))
(assert (and (valid i) (valid j)))
(push)
; Non-vacuity: there can be a pair spanning both partitions.
(assert (and (< i methods) (>= j methods)))
(check-sat)
(pop)
(assert (or
  ; No item indexes beyond the original partition.
  (< (source methods i) 0)
  (>= (source methods i) (ite (isError methods i) errors methods))
  ; Different positions cannot alias the same source occurrence.
  (and (distinct i j) (= (isError methods i) (isError methods j))
       (= (source methods i) (source methods j)))
  ; Growing the overload set retains both provenance and relative order.
  (distinct (source methods i) (source nextMethods (relocate i)))
  (distinct (isError methods i) (isError nextMethods (relocate i)))
  (and (< i j) (>= (relocate i) (relocate j)))
  ; Creator metadata selects the last method, never an error.
  (isError methods (- methods 1))
  (and (not (isError methods i)) (> i (- methods 1)))))
(check-sat)
