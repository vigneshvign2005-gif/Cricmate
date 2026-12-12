package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    List<Delivery> findByInningsIdAndDeletedFalseOrderBySequenceNumberAsc(Long inningsId);
    List<Delivery> findByInningsIdOrderBySequenceNumberAsc(Long inningsId);
    Optional<Delivery> findByInningsIdAndClientDeliveryId(Long inningsId, String clientDeliveryId);
}

