package ma.cloudnative.commandes;
import jakarta.validation.Valid; import jakarta.validation.constraints.Min; import jakarta.validation.constraints.NotBlank; import org.springframework.http.HttpStatus; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException; import java.time.Instant; import java.util.*; import java.util.concurrent.*; import java.util.concurrent.atomic.AtomicLong;
@RestController @RequestMapping("/api/orders") public class ControleurCommandes {
 private final Map<Long,PurchaseOrder> orders=new ConcurrentHashMap<>(); private final AtomicLong ids=new AtomicLong();
 @GetMapping public Collection<PurchaseOrder> all(){return orders.values().stream().sorted(Comparator.comparing(PurchaseOrder::id)).toList();}
 @GetMapping("/{id}") public PurchaseOrder one(@PathVariable("id") long id){var o=orders.get(id);if(o==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Commande introuvable");return o;}
 @PostMapping @ResponseStatus(HttpStatus.CREATED) public PurchaseOrder create(@Valid @RequestBody OrderInput in){var o=new PurchaseOrder(ids.incrementAndGet(),in.customer(),in.productId(),in.quantity(),Instant.now());orders.put(o.id(),o);return o;}
 @GetMapping("/simulate-failure") public Map<String,String> failure(@RequestParam(name="delayMs",defaultValue="1000") long delayMs){try{Thread.sleep(Math.min(delayMs,5000));}catch(InterruptedException e){Thread.currentThread().interrupt();}throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Défaillance de démonstration demandée");}
 public record PurchaseOrder(long id,String customer,long productId,int quantity,Instant createdAt){} public record OrderInput(@NotBlank String customer,@Min(1) long productId,@Min(1) int quantity){}
}
