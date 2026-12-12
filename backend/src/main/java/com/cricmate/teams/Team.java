package com.cricmate.teams;

import com.cricmate.users.User;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "teams")
public class Team {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(name = "short_name", nullable = false, length = 12)
    private String shortName;

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Column(nullable = false, length = 100)
    private String city;

    @Column(name = "home_ground", length = 150)
    private String homeGround;

    @Column(name = "captain_player_id")
    private Long captainPlayerId;

    @Column(name = "vice_captain_player_id")
    private Long viceCaptainPlayerId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "manager_user_id", nullable = false)
    private User manager;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getShortName() { return shortName; }
    public void setShortName(String shortName) { this.shortName = shortName; }
    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getHomeGround() { return homeGround; }
    public void setHomeGround(String homeGround) { this.homeGround = homeGround; }
    public Long getCaptainPlayerId() { return captainPlayerId; }
    public void setCaptainPlayerId(Long captainPlayerId) { this.captainPlayerId = captainPlayerId; }
    public Long getViceCaptainPlayerId() { return viceCaptainPlayerId; }
    public void setViceCaptainPlayerId(Long viceCaptainPlayerId) { this.viceCaptainPlayerId = viceCaptainPlayerId; }
    public User getManager() { return manager; }
    public void setManager(User manager) { this.manager = manager; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

